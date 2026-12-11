using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;
namespace RebornLauncher {
 static class Storage {
  public static readonly string Dir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"RebornLauncher");
  public static readonly string Exe=Path.Combine(Dir,"RebornLauncher.exe");
  public static readonly string FilePath=Path.Combine(Dir,"device.dat");
  public static DeviceState Load(){if(!File.Exists(FilePath))return Core.NewState();return new JavaScriptSerializer().Deserialize<DeviceState>(Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(FilePath),null,DataProtectionScope.CurrentUser)));}
  public static void Save(DeviceState state){Directory.CreateDirectory(Dir);var bytes=ProtectedData.Protect(Encoding.UTF8.GetBytes(new JavaScriptSerializer().Serialize(state)),null,DataProtectionScope.CurrentUser);var temp=FilePath+".tmp";File.WriteAllBytes(temp,bytes);if(File.Exists(FilePath))File.Replace(temp,FilePath,null);else File.Move(temp,FilePath);}
  public static Mutex Lock(){return new Mutex(false,"Local\\RebornLauncher-"+Core.Hash(Environment.UserName).Substring(0,16));}
 }
 static class Program {
  [STAThread] static void Main(string[] args) {
   Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
   try { if(args.Length>0){if(args.Length!=1)throw new Exception("Invalid launcher arguments.");var result=Handle(args[0]);if(result!=null)Application.Run(new LaunchStatusForm(result));return;}Application.Run(new MainForm()); }
   catch(Exception e){MessageBox.Show(e.Message,"Reborn Launcher",MessageBoxButtons.OK,MessageBoxIcon.Warning);}
  }
  static LaunchResult Handle(string link){using(var gate=Storage.Lock()) { if(!gate.WaitOne(5000))throw new Exception("Another request is active. Try again.");try {
   if(!File.Exists(Storage.FilePath))throw new Exception("Open Reborn Launcher and pair this PC first.");var state=Storage.Load();var t=Core.Verify(link,state,Core.Now());
   if(t.action=="direct-join")return DirectJoin(t,link,state);
   if(t.action=="join")throw new Exception("Open the server on Reborn and click Join server for a new direct request.");
   string message=t.action=="pair"?"Pair this PC with Reborn account @"+t.username+"?\n\nSite: "+TrustedSite.Origin:
     "Launch Battlefield 4 through "+(t.store=="ea"?"EA app":"Steam")+"?\n\nRequested by @"+t.username+" on "+TrustedSite.Origin;
   if(MessageBox.Show(message,"Reborn Launcher",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return null;
   // Revalidate after the user prompt, which may have stayed open beyond expiry.
   Core.Verify(link,state,Core.Now());state.Used.Add(t.nonce);if(state.Used.Count>100)state.Used.RemoveAt(0);
   if(t.action=="pair"){state.Account=t.account;state.Username=t.username;Storage.Save(state);OpenReadyPage(state);return new LaunchResult("Paired with @"+t.username,"Your PC is paired. Choose Join server on Reborn.",false,false);}
   if(t.store=="ea"){string uri=Core.EaLaunchUri(state.EaOffers);Storage.Save(state);OpenSite(uri);return new LaunchResult("Launch requested through EA app","Check EA app for installation, ownership or sign-in prompts. Local process detection below does not confirm a server connection.",true,false);}
   string steam=FindSteam(state.SteamPath);if(steam==null)throw new Exception("Steam was not found. Open Reborn Launcher and choose your Steam.exe installation.");Storage.Save(state);
   Process.Start(new ProcessStartInfo{FileName=steam,Arguments="-applaunch 1238860",UseShellExecute=false,WorkingDirectory=Path.GetDirectoryName(steam)});
   return new LaunchResult("Launch requested through Steam","Check Steam and EA app for installation or sign-in prompts. Local process detection below does not confirm a server connection.",true,false);
   }finally{gate.ReleaseMutex();}} }
  static LaunchResult DirectJoin(Ticket ticket,string link,DeviceState state) {
   string args=Core.DirectJoinArguments(ticket.gameId);
   string path=FindBf4(state.Bf4Path);
   if(path==null)throw new Exception("Open Reborn Bridge, choose your installed bf4.exe, then click Join server on Reborn again.");
   if(MessageBox.Show("Join BF4 game "+ticket.gameId+"?\n\nRequested by @"+ticket.username+" on "+TrustedSite.Origin,"Reborn Bridge",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return null;
   Core.Verify(link,state,Core.Now());
   var running=Process.GetProcessesByName("bf4");
   foreach(var process in running)process.Dispose();
   if(running.Length!=0)throw new Exception("BF4 is already running. Exit the game when ready, then click Join server on Reborn again.");
   state.Used.Add(ticket.nonce);if(state.Used.Count>100)state.Used.RemoveAt(0);
   Storage.Save(state);
   using(Process.Start(new ProcessStartInfo{FileName=path,Arguments=args,WorkingDirectory=Path.GetDirectoryName(path),UseShellExecute=false})){}
   return new LaunchResult("BF4 direct join requested","Target game ID: "+ticket.gameId+"\nCheck BF4 for server entry or queue information.",true,true);
  }
  internal static void OpenReadyPage(DeviceState state) {
   OpenSite(TrustedSite.Origin+"/bf4/launcher?ready="+Uri.EscapeDataString(state.Device)+ServerQuery("&"));
  }
  internal static string ServerQuery(string prefix) {
   return String.IsNullOrEmpty(TrustedSite.SetupServer) ? "" : prefix+"server="+Uri.EscapeDataString(TrustedSite.SetupServer);
  }
  internal static bool ValidBf4(string path) {
   return !String.IsNullOrEmpty(path) && System.Text.RegularExpressions.Regex.IsMatch(path,@"\A[A-Za-z]:[\\/]") && String.Equals(Path.GetFileName(path),"bf4.exe",StringComparison.OrdinalIgnoreCase) && File.Exists(path);
  }
  internal static string FindBf4(string configured) {
   if(ValidBf4(configured))return configured;
   using(var hive=RegistryKey.OpenBaseKey(RegistryHive.LocalMachine,RegistryView.Registry32))
   using(var key=hive.OpenSubKey(@"SOFTWARE\EA Games\Battlefield 4")){
    string folder=key==null?null:key.GetValue("Install Dir") as string;
    if(!String.IsNullOrEmpty(folder)){string exe=Path.Combine(folder,"bf4.exe");if(ValidBf4(exe))return exe;}
   }
   return null;
  }
  internal static string FindSteam(string configured){if(ValidSteam(configured))return configured;using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Valve\Steam")){var s=key==null?null:key.GetValue("SteamExe") as string;if(ValidSteam(s))return s;}var fallback=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),"Steam","steam.exe");return ValidSteam(fallback)?fallback:null;}
  internal static bool ValidSteam(string p){return !String.IsNullOrEmpty(p)&&Path.IsPathRooted(p)&&!p.StartsWith(@"\\")&&String.Equals(Path.GetFileName(p),"steam.exe",StringComparison.OrdinalIgnoreCase)&&File.Exists(p);}
  internal static void OpenSite(string url){Process.Start(new ProcessStartInfo{FileName=url,UseShellExecute=true});}
 }
 sealed class MainForm:Form {
  Label status;NotifyIcon tray;bool exiting;System.Windows.Forms.Timer statusTimer;
  public MainForm(){Text="Reborn BF4 Bridge · Windows 0.5";ClientSize=new Size(580,540);MinimumSize=new Size(590,570);StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(17,22,28);ForeColor=Color.White;Font=new Font("Segoe UI",10);
   var layout=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(20),AutoScroll=true};Controls.Add(layout);
   layout.Controls.Add(new Label{Text="BATTLELOG REBORN",Font=new Font("Segoe UI",18,FontStyle.Bold),AutoSize=true,ForeColor=Color.Orange});
   layout.Controls.Add(new Label{Text="Windows companion 0.5 · Battlefield 4 / EA app + Steam",AutoSize=true});status=new Label{AutoSize=false,Width=525,Height=95};layout.Controls.Add(status);
   Add(layout,"Repair installation",Setup);Add(layout,"Pair with my Reborn account",Pair);Add(layout,"Choose bf4.exe for direct join",ChooseBf4);Add(layout,"Configure EA app launch",ChooseEa);Add(layout,"Choose Steam.exe",ChooseSteam);Add(layout,"Open Reborn launcher page",()=>Program.OpenSite(TrustedSite.Origin+"/bf4/launcher"));Add(layout,"Unpair this PC",Unpair);Add(layout,"Unregister browser links",Unregister);
   layout.Controls.Add(new Label{Text="No administrator access required. No EA password is stored.\nClosing this window minimizes it to the tray; Exit stops the app.",AutoSize=true});
   var menu=new ContextMenuStrip();menu.Items.Add("Open",null,(s,e)=>{Show();WindowState=FormWindowState.Normal;Activate();RefreshState();});menu.Items.Add("Exit",null,(s,e)=>{exiting=true;Close();});tray=new NotifyIcon{Icon=SystemIcons.Application,Text="Reborn Launcher",Visible=true,ContextMenuStrip=menu};tray.DoubleClick+=(s,e)=>{Show();Activate();RefreshState();};
   FormClosing+=(s,e)=>{if(!exiting&&e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();}else{tray.Visible=false;tray.Dispose();}};
   Activated+=(s,e)=>RefreshState();WithState(state=>{});RefreshState();statusTimer=new System.Windows.Forms.Timer{Interval=2000};statusTimer.Tick+=(s,e)=>RefreshState();statusTimer.Start();FormClosed+=(s,e)=>statusTimer.Dispose();
  }
  protected override void OnShown(EventArgs e) {
   base.OnShown(e);
   if(!String.Equals(Application.ExecutablePath,Storage.Exe,StringComparison.OrdinalIgnoreCase)) {
    try { Setup(); } catch(Exception ex) { MessageBox.Show(ex.Message,"Reborn Bridge Setup"); }
   }
  }
  void Setup() {
   if(!Install())return;
   var state=Storage.Load();
   if(Program.FindBf4(state.Bf4Path)==null)ChooseBf4();
   state=Storage.Load();
   if(Program.FindBf4(state.Bf4Path)==null)return;
   if(String.IsNullOrEmpty(state.Account))Pair();
   else Program.OpenReadyPage(state);
   Hide();
  }
  void Add(Control c,string label,Action action){var b=new Button{Text=label,Width=525,Height=33,FlatStyle=FlatStyle.Flat};b.Click+=(s,e)=>{try{action();RefreshState();}catch(Exception ex){MessageBox.Show(ex.Message,"Reborn Launcher");}};c.Controls.Add(b);}
  void WithState(Action<DeviceState> action){using(var gate=Storage.Lock()){if(!gate.WaitOne(5000))throw new Exception("Another launcher request is active.");try{var state=Storage.Load();action(state);Storage.Save(state);}finally{gate.ReleaseMutex();}}}
  void RefreshState(){try{var processes=Process.GetProcessesByName("bf4");bool running=processes.Length>0;foreach(var process in processes)process.Dispose();var s=Storage.Load();status.Text="Account: "+(String.IsNullOrEmpty(s.Account)?"not paired":"@"+s.Username)+"\nSteam: "+(Program.FindSteam(s.SteamPath)==null?"choose installation":"found")+"\nEA app BF4: "+(String.IsNullOrEmpty(s.EaOffers)?"choose BF4 installation":"configured")+"\nBF4 process: "+(running?"detected locally":"not detected");}catch(Exception e){status.Text=e.Message;}}
  bool Install(){
   // Read the embedded site before registering this download as the user's handler.
   if(String.IsNullOrEmpty(TrustedSite.Origin))throw new Exception("Invalid Reborn installer.");
   Directory.CreateDirectory(Storage.Dir);
   using(var existing=Registry.CurrentUser.OpenSubKey(@"Software\Classes\reborn\shell\open\command")){string cmd=existing==null?null:existing.GetValue("") as string;if(cmd!=null&&!cmd.StartsWith("\""+Storage.Exe+"\"",StringComparison.OrdinalIgnoreCase)&&MessageBox.Show("Another application uses reborn:// links. Replace its registration?","Reborn Launcher",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return false;}
   var running=Application.ExecutablePath;
   if(!String.Equals(running,Storage.Exe,StringComparison.OrdinalIgnoreCase)){
    var staged=Path.Combine(Storage.Dir,Guid.NewGuid().ToString()+".tmp");
    try {
     File.Copy(running,staged);
     if(File.Exists(Storage.Exe))File.Replace(staged,Storage.Exe,null);
     else File.Move(staged,Storage.Exe);
    } catch(IOException) {
     throw new IOException("Close any running Reborn Bridge from the system tray, then choose Repair installation to retry.");
    } finally {if(File.Exists(staged))File.Delete(staged);}
   }
   using(var key=Registry.CurrentUser.CreateSubKey(@"Software\Classes\reborn")){key.SetValue("","URL:Reborn Launcher");key.SetValue("URL Protocol","");using(var command=key.CreateSubKey(@"shell\open\command"))command.SetValue("","\""+Storage.Exe+"\" \"%1\"");}
   return true;}
  void Pair(){WithState(s=>{if(!String.IsNullOrEmpty(s.Account))throw new Exception("Already paired. Use Unpair first if you want to switch accounts.");Program.OpenSite(TrustedSite.Origin+"/bf4/launcher"+Program.ServerQuery("?")+"#device="+s.Device+"&challenge="+s.Challenge);});}
  void ChooseBf4(){using(var dialog=new OpenFileDialog{Title="Choose the installed Battlefield 4 game",Filter="Battlefield 4|bf4.exe",CheckFileExists=true}){
   if(dialog.ShowDialog()!=DialogResult.OK)return;
   if(!Program.ValidBf4(dialog.FileName))throw new Exception("Choose bf4.exe on a local drive.");
   WithState(s=>s.Bf4Path=dialog.FileName);
  }}
  void ChooseEa(){using(var dialog=new OpenFileDialog{Title="Choose bf4.exe from your EA app BF4 installation",Filter="Battlefield 4 executable|bf4.exe",CheckFileExists=true}){if(dialog.ShowDialog()!=DialogResult.OK)return;string path=dialog.FileName;if(!Path.IsPathRooted(path)||path.StartsWith(@"\\")||!String.Equals(Path.GetFileName(path),"bf4.exe",StringComparison.OrdinalIgnoreCase))throw new Exception("Choose a local bf4.exe installation.");string manifest=Path.Combine(Path.GetDirectoryName(path),"__Installer","installerdata.xml");if(!File.Exists(manifest))throw new Exception("BF4 installerdata.xml was not found. Select bf4.exe in the main installation folder. Repair BF4 in EA app if its installer manifest is missing.");if(new FileInfo(manifest).Length>1024*1024)throw new Exception("Invalid BF4 installer manifest.");string offers=Core.EaOffersFromManifest(File.ReadAllText(manifest));if(MessageBox.Show("Use the EA app content IDs from this BF4 installation?\n\n"+Path.GetDirectoryName(path)+"\n\nThis configures only local EA app launch; the website cannot change these IDs.","Reborn Launcher",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;WithState(s=>{s.EaOffers=offers;s.Bf4Path=path;});}}
  void ChooseSteam(){using(var dialog=new OpenFileDialog{Title="Choose your installed Steam.exe",Filter="Steam executable|steam.exe",CheckFileExists=true}){if(dialog.ShowDialog()!=DialogResult.OK)return;if(!Program.ValidSteam(dialog.FileName))throw new Exception("Choose a local steam.exe file.");WithState(s=>s.SteamPath=dialog.FileName);}}
  void Unpair(){if(MessageBox.Show("Forget this PC's local pairing? Also revoke its old entry on the Reborn website.","Reborn Launcher",MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return;WithState(s=>{var fresh=Core.NewState();s.Device=fresh.Device;s.Challenge=fresh.Challenge;s.Account=null;s.Username=null;s.Used.Clear();});}
  void Unregister(){using(var key=Registry.CurrentUser.OpenSubKey(@"Software\Classes\reborn\shell\open\command")){var cmd=key==null?null:key.GetValue("") as string;if(cmd==null||!cmd.StartsWith("\""+Storage.Exe+"\"",StringComparison.OrdinalIgnoreCase))throw new Exception("The registered handler does not belong to this installation.");}Registry.CurrentUser.DeleteSubKeyTree(@"Software\Classes\reborn",false);MessageBox.Show("Browser links unregistered. Exit the launcher before deleting its installation folder: "+Storage.Dir);}
 }
}
