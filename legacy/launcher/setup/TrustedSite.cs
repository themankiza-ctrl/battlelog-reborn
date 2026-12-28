using System;
using System.IO;
using System.Reflection;
using System.Text;

namespace RebornLauncher {
 // cPanel appends only its public ticket-verification settings to the compiled download.
 static class TrustedSite {
  public static readonly string Origin, Modulus, Exponent, SetupServer;
  static TrustedSite() {
   using (var stream = File.OpenRead(Assembly.GetExecutingAssembly().Location))
   using (var reader = new BinaryReader(stream)) {
    stream.Seek(-8, SeekOrigin.End);
    int length = reader.ReadInt32();
    if (Encoding.ASCII.GetString(reader.ReadBytes(4)) != "RBQ1" || length < 1 || length > 16384 || length > stream.Length - 8)
     throw new InvalidDataException("Download Reborn Bridge Setup from your Reborn site again.");
    stream.Seek(-8L - length, SeekOrigin.End);
    string[] fields = Encoding.UTF8.GetString(reader.ReadBytes(length)).Split('\n');
    Uri site;
    if (fields.Length != 4 || !Uri.TryCreate(fields[0], UriKind.Absolute, out site) ||
        site.Scheme != "https" || site.GetLeftPart(UriPartial.Authority) != fields[0] || site.UserInfo.Length != 0)
     throw new InvalidDataException("Invalid Reborn site in installer.");
    Origin = fields[0]; Modulus = fields[1]; Exponent = fields[2];
    SetupServer = System.Text.RegularExpressions.Regex.IsMatch(fields[3], @"\A[a-zA-Z0-9_-]{1,128}\z") ? fields[3] : "";
   }
  }
 }
}
