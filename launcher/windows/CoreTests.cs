using System;using System.IO;using System.Web.Script.Serialization;
namespace RebornLauncher {
 class Vector {public string label,link;public DeviceState state;public long now;public bool valid;}
 class EaVector {public string xml,offers;public bool valid;}
 class CoreTests {static int Main(string[] args){int failed=0;var vectors=new JavaScriptSerializer().Deserialize<Vector[]>(File.ReadAllText(args[0]));foreach(var v in vectors){bool accepted;try{Core.Verify(v.link,v.state,v.now);accepted=true;}catch{accepted=false;}if(accepted!=v.valid){Console.WriteLine("FAIL: "+v.label);failed++;}}Console.WriteLine((vectors.Length-failed)+"/"+vectors.Length+" signed-ticket checks passed");if(args.Length>1){var cases=new JavaScriptSerializer().Deserialize<EaVector[]>(File.ReadAllText(args[1]));foreach(var c in cases){bool ok;string offers=null;try{offers=Core.EaOffersFromManifest(c.xml);ok=true;}catch{ok=false;}if(ok!=c.valid||(ok&&offers!=c.offers)){Console.WriteLine("FAIL: EA manifest "+c.xml);failed++;}}Console.WriteLine("EA manifest checks: "+cases.Length);}return failed==0?0:1;}}
}
