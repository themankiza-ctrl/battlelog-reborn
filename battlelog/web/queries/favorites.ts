import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../lib/api";
import { clientId } from "../lib/format";

export function useFavorites() {
  return useQuery(orpc.favorites.list.queryOptions({ input: { clientId: clientId() } }));
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  const key = orpc.favorites.list.queryKey({ input: { clientId: clientId() } });
  return useMutation({
    ...orpc.favorites.toggle.mutationOptions(),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: key });
      const prev = qc.getQueryData<any[]>(key);
      const id = `${v.clientId}:${v.game}:${v.serverId}`;
      qc.setQueryData<any[]>(key, (old = []) =>
        old.some((f) => f.game === v.game && f.serverId === v.serverId) ? old.filter((f) => !(f.game === v.game && f.serverId === v.serverId)) : [{ ...v, id, createdAt: new Date() }, ...old],
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => ctx?.prev && qc.setQueryData(key, ctx.prev),
    onSettled: () => qc.invalidateQueries({ queryKey: key }),
  });
}
