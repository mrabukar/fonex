import type { Metadata } from "next";
import { connection } from "next/server";
import type { PaginatedResult } from "@fonex/shared";
import { PartnersPage } from "@/components/shop/content/partners-page";
import { apiClient } from "@/lib/api-client";
import type { Partner } from "@/lib/types";

export const metadata: Metadata = {
  title: "Partners",
  description:
    "The manufacturers, shops, technology providers and community organizations that work with Fonex, and how to join them.",
};

async function loadPartners(): Promise<Partner[]> {
  await connection();
  try {
    return (await apiClient.get<PaginatedResult<Partner>>("/api/partners?pageSize=100")).data;
  } catch (err) {
    // The rest of the page still helps someone who wants to join.
    console.error("The partners didn't load", err);
    return [];
  }
}

export default async function Page() {
  return <PartnersPage partners={await loadPartners()} />;
}
