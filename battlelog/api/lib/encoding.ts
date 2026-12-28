export type Encoding = "br" | "gzip";

/** Best supported Accept-Encoding token. A q-value of 0 means the client refuses it. */
export function acceptedEncoding(header: string | null): Encoding | null {
  const accepted = new Set((header ?? "").toLowerCase().split(",").flatMap((part) => {
    const [token, ...parameters] = part.split(";").map((value) => value.trim());
    return parameters.some((value) => /^q=0(?:\.0*)?$/.test(value)) ? [] : [token];
  }));
  return accepted.has("br") ? "br" : accepted.has("gzip") ? "gzip" : null;
}
