using System;
using System.Diagnostics;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Windows.Forms;
namespace RebornLauncher {
 sealed class LaunchResult {
  public string Title,Message;public bool Monitor,Join;
  public LaunchResult(string title,string message,bool monitor,bool join){Title=title;Message=message;Monitor=monitor;Join=join;}
 }
 sealed class LaunchStatusForm:Form {
  [DllImport("user32.dll")]static extern bool SetForegroundWindow(IntPtr handle);
  [DllImport("user32.dll")]static extern bool ShowWindowAsync(IntPtr handle,int command);
  readonly Label processLabel;readonly Button returnButton;readonly System.Windows.Forms.Timer timer;
  readonly DateTime started=DateTime.UtcNow;bool seenRunning;
  public LaunchStatusForm(LaunchResult result){
   Text="Reborn Launcher 0.3 — "+result.Title;ClientSize=new Size(650,470);MinimumSize=new Size(670,510);StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(14,20,27);ForeColor=Color.White;Font=new Font("Segoe UI",10);
   var layout=new FlowLayoutPanel{Dock=DockStyle.Fill,FlowDirection=FlowDirection.TopDown,WrapContents=false,Padding=new Padding(24),AutoScroll=true};Controls.Add(layout);
   layout.Controls.Add(new Label{Text="BATTLELOG REBORN  /  0.3",Font=new Font("Segoe UI",17,FontStyle.Bold),ForeColor=Color.Orange,AutoSize=true});
   layout.Controls.Add(new Label{Text=result.Title,Font=new Font("Segoe UI",13,FontStyle.Bold),AutoSize=true,Margin=new Padding(0,16,0,12)});
   layout.Controls.Add(new Label{Text=result.Message,AutoSize=true,MaximumSize=new Size(585,0)});
   processLabel=new Label{Width=585,Height=65,ForeColor=Color.LightSkyBlue,Margin=new Padding(0,20,0,4)};layout.Controls.Add(processLabel);
   var buttons=new FlowLayoutPanel{Width=595,Height=83,WrapContents=true};layout.Controls.Add(buttons);
   returnButton=Button("Return to BF4",()=>BringGameForward());buttons.Controls.Add(returnButton);
   buttons.Controls.Add(Button("Open Reborn",()=>Program.OpenSite(TrustedSite.Origin+(result.Join?"/bf4/servers":"/bf4/launcher"))));
   buttons.Controls.Add(Button("Open EA app",()=>Program.OpenSite("origin2://library/open?")));
   buttons.Controls.Add(Button("Close status",()=>Close()));
   layout.Controls.Add(new Label{Text="This window reports only local process status. Live server / queue status appears in the browser. Closing this window does not cancel a join or stop BF4.",AutoSize=true,MaximumSize=new Size(585,0),ForeColor=Color.Silver,Font=new Font("Segoe UI",9)});
   timer=new System.Windows.Forms.Timer{Interval=2000};timer.Tick+=(s,e)=>RefreshProcess(result.Monitor);FormClosed+=(s,e)=>timer.Dispose();RefreshProcess(result.Monitor);timer.Start();
  }
  Button Button(string label,Action action){var b=new Button{Text=label,Width=139,Height=33,FlatStyle=FlatStyle.Flat};b.Click+=(s,e)=>{try{action();}catch(Exception ex){processLabel.Text=ex.Message;}};return b;}
  void RefreshProcess(bool monitor){
   bool running=false,window=false;
   foreach(var p in Process.GetProcessesByName("bf4")){using(p){running=true;try{window|=p.MainWindowHandle!=IntPtr.Zero;}catch{}}}
   returnButton.Enabled=window;
   if(!monitor){processLabel.Text="Ready for your next request on Reborn.";return;}
   if(running){seenRunning=true;processLabel.Text="BF4 process detected on this PC.\nServer entry is confirmed only by Battlelog's game-ready report.";}
   else if(seenRunning)processLabel.Text="BF4 process is no longer running.\nPrepare a new request on Reborn if you want to try again.";
   else processLabel.Text=(DateTime.UtcNow-started).TotalSeconds<60?"Waiting for the BF4 process…\nCheck the browser and EA app for prompts.":"BF4 has not started yet.\nCheck EA app / Steam and the Battlelog launch panel before retrying.";
  }
  void BringGameForward(){foreach(var p in Process.GetProcessesByName("bf4")){using(p){var handle=p.MainWindowHandle;if(handle==IntPtr.Zero)continue;ShowWindowAsync(handle,9);if(!SetForegroundWindow(handle))processLabel.Text="Windows kept focus in another app. Use Alt+Tab to select Battlefield 4.";return;}}processLabel.Text="BF4 has no visible window yet.";}
 }
}
