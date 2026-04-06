import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customFetch } from "./custom-fetch";

export interface NextOfKinEntry {
  id: number;
  userId: number;
  name: string;
  phone: string;
  email: string | null;
  relationship: string;
  sharePercentage: number;
  createdAt: string;
}

export interface AddNokBody {
  name: string;
  phone: string;
  email?: string;
  relationship: string;
  sharePercentage?: number;
}

const NOK_KEY = ["next-of-kin"];

export function useListNextOfKin() {
  return useQuery({
    queryKey: NOK_KEY,
    queryFn: () =>
      customFetch<{ success: boolean; nextOfKin: NextOfKinEntry[] }>("/api/auth/next-of-kin"),
    select: (d) => d.nextOfKin,
  });
}

export function useAddNextOfKin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AddNokBody) =>
      customFetch<{ success: boolean; nextOfKin: NextOfKinEntry }>("/api/auth/next-of-kin", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: NOK_KEY }),
  });
}

export function useUpdateNextOfKinEntry() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: AddNokBody & { id: number }) =>
      customFetch<{ success: boolean; nextOfKin: NextOfKinEntry }>(`/api/auth/next-of-kin/${id}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: NOK_KEY }),
  });
}

export function useDeleteNextOfKin() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      customFetch<{ success: boolean }>(`/api/auth/next-of-kin/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: NOK_KEY }),
  });
}

export function useTransferSharesToNokById() {
  return useMutation({
    mutationFn: ({ sharesAmount, nokId }: { sharesAmount: number; nokId: number }) =>
      customFetch<{ success: boolean; message: string; sharesTransferred: number; recipient: string }>(
        "/api/auth/transfer-shares",
        {
          method: "POST",
          body: JSON.stringify({ sharesAmount, nokId }),
        }
      ),
  });
}
