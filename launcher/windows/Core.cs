using System;
using System.Collections.Generic;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Web.Script.Serialization;
using System.IO;
using System.Xml;
namespace RebornLauncher {
 public sealed class Ticket { public int v; public string action,device,proof,game,account,username,site,nonce,store,server,gameId; public long issued,expires; }
 public sealed class DeviceState { public string Device,Challenge,Account,Username,SteamPath,EaOffers,Bf4Path; public List<string> Used = new List<string>(); }
 public static class Core {
  public static string Hash(string s) { using(var h=SHA256.Create())return BitConverter.ToString(h.ComputeHash(Encoding.UTF8.GetBytes(s))).Replace("-","").ToLowerInvariant(); }
  public static string Secret() { var bytes=new byte[32];using(var r=RandomNumberGenerator.Create())r.GetBytes(bytes);return BitConverter.ToString(bytes).Replace("-","").ToLowerInvariant(); }
  public static long Now() { return (long)(DateTime.UtcNow-new DateTime(1970,1,1)).TotalMilliseconds; }
  public static DeviceState NewState() { return new DeviceState {Device=Guid.NewGuid().ToString(),Challenge=Secret()}; }
  static byte[] Decode(string s) { if(!Regex.IsMatch(s,@"^[A-Za-z0-9_-]+$"))throw new Exception("Invalid ticket encoding.");s=s.Replace('-','+').Replace('_','/');return Convert.FromBase64String(s.PadRight((s.Length+3)/4*4,'=')); }
  public static string DirectJoinArguments(string id) {
   ulong number;
   if(id==null || !Regex.IsMatch(id,@"\A[1-9][0-9]{0,19}\z") || !UInt64.TryParse(id,out number))throw new Exception("Invalid BF4 game ID.");
   return "-gameMode MP -role soldier -asSpectator false -gameId "+id;
  }
  public static string EaLaunchUri(string offers) {
   if(String.IsNullOrEmpty(offers)||offers.Length>2048||!Regex.IsMatch(offers,@"\A[A-Za-z0-9._:-]{1,80}(,[A-Za-z0-9._:-]{1,80}){0,63}\z"))throw new Exception("Choose your BF4 installation to configure EA app launch first.");
   return "origin2://game/launch/?offerIds="+Uri.EscapeDataString(offers).Replace("%2C",",");
  }
  public static string EaOffersFromManifest(string xml) {
   var ids=new List<string>();var settings=new XmlReaderSettings{DtdProcessing=DtdProcessing.Prohibit,XmlResolver=null,MaxCharactersInDocument=1024*1024};
   using(var reader=XmlReader.Create(new StringReader(xml),settings)){while(!reader.EOF){if(reader.NodeType==XmlNodeType.Element&&String.Equals(reader.LocalName,"contentID",StringComparison.OrdinalIgnoreCase)){string id=reader.ReadElementContentAsString().Trim();if(!ids.Contains(id))ids.Add(id);}else reader.Read();}}
   string offers=String.Join(",",ids.ToArray());EaLaunchUri(offers);return offers;
  }
  public static string ServerUrl(Ticket t,string link) {
   Guid guid;if(t.action!="join"||!Guid.TryParseExact(t.server,"D",out guid))throw new Exception("Invalid server request.");
   return "https://battlelog.battlefield.com/bf4/servers/show/pc/"+guid.ToString()+"/#rebornJoin="+Uri.EscapeDataString(link.Substring(16));
  }
  public static Ticket Verify(string link, DeviceState state, long now) {
   if(link==null||link.Length>4096||!link.StartsWith("reborn://ticket/",StringComparison.Ordinal))throw new Exception("Unsupported launcher link.");
   string[] parts=link.Substring(16).Split('.');if(parts.Length!=2)throw new Exception("Invalid ticket.");
   using(var rsa=new RSACryptoServiceProvider()) { rsa.PersistKeyInCsp=false;rsa.ImportParameters(new RSAParameters{Modulus=Convert.FromBase64String(TrustedSite.Modulus),Exponent=Convert.FromBase64String(TrustedSite.Exponent)});if(!rsa.VerifyData(Encoding.ASCII.GetBytes(parts[0]),CryptoConfig.MapNameToOID("SHA256"),Decode(parts[1])))throw new Exception("This request was not signed by your trusted Reborn site."); }
   Ticket t=new JavaScriptSerializer().Deserialize<Ticket>(Encoding.UTF8.GetString(Decode(parts[0])));
   Guid parsed;
   if(t==null||(t.v!=1&&t.v!=2&&t.v!=3)||t.game!="bf4"||(t.action!="pair"&&t.action!="launch"&&t.action!="join"&&t.action!="direct-join")||t.site!=TrustedSite.Origin||!Guid.TryParseExact(t.nonce,"D",out parsed)||!Guid.TryParseExact(t.account,"D",out parsed))throw new Exception("Unsupported request.");
   if(t.v==3){
    if(t.action!="direct-join" || t.server!=null || t.store!=null)throw new Exception("Unsupported direct join ticket.");
    DirectJoinArguments(t.gameId);
   }else if(t.action=="direct-join" || t.gameId!=null)throw new Exception("Unsupported ticket version.");
   if(t.v==1&&(t.action=="join"||t.store!=null||t.server!=null))throw new Exception("Update Reborn Launcher for this request.");
   if(t.v==2&&((t.action=="pair")||(t.store!="ea"&&t.store!="steam")||(t.action=="join"&&(t.store!="ea"||!Guid.TryParseExact(t.server,"D",out parsed)))||(t.action=="launch"&&t.server!=null)))throw new Exception("Unsupported game or server request.");
   if(t.issued>now+30000||t.expires<=now||t.expires<=t.issued||t.expires-t.issued>60000)throw new Exception("Request expired or your clock is incorrect. Request a new link on the site.");
   if(t.device!=state.Device||t.proof!=Hash(state.Challenge))throw new Exception("This request belongs to another PC. Pair this launcher first.");
   if(state.Used.Contains(t.nonce))throw new Exception("This request has already been used.");
   if(t.action!="pair"&&(String.IsNullOrEmpty(state.Account)||t.account!=state.Account))throw new Exception("Pair this PC with the correct Reborn account first.");
   return t;
  }
 }
}
