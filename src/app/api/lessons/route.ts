import { lessons } from "@/content/lessons";
import { json, route } from "@/lib/api";
import { approvedPages } from "@/lib/store";

export const GET = route({}, () => json({ lessons, pages: approvedPages() }));
