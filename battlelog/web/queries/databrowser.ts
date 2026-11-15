import { useQuery } from "@tanstack/react-query";
import { orpc } from "../lib/api";

export function useDirectory(path: string, enabled = true) {
  return useQuery({ ...orpc.databrowser.list.queryOptions({ input: { path } }), enabled, staleTime: Infinity });
}

export function useDataFile(path: string | null) {
  return useQuery({
    ...orpc.databrowser.file.queryOptions({ input: { path: path ?? "" } }),
    enabled: !!path,
    staleTime: Infinity,
  });
}
