/**
 * Runs the app's own pages and layouts in the browser: the async page functions that fetch on the
 * server are called here, inside the store's lock, and what they return is rendered.
 */
import { Component, Fragment, isValidElement, useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import Failed from "@/app/error";
import { metadata as site } from "@/app/layout";
import NotFoundPage from "@/app/not-found";
import { demoUserFor, startSession, userFromToken } from "@/lib/auth";
import { matcher } from "./api";
import { session } from "./session";
import { withStore } from "./store";

type Props = Record<string, unknown>;
type ServerComponent = (props: Props) => ReactNode | Promise<ReactNode>;
interface Module {
  default: ServerComponent;
  metadata?: { title?: string };
  generateMetadata?: (props: Props) => Promise<{ title?: string }>;
}

const pages = import.meta.glob<Module>("../src/app/**/page.tsx");
const layouts = import.meta.glob<Module>("../src/app/*/layout.tsx");
const match = matcher(Object.keys(pages), /\/page\.tsx$/);

const BASE = import.meta.env.BASE_URL.replace(/\/$/, "");

/** "/learn/lesson/E1#E1-2" -> "/shopready/learn/lesson/E1/#E1-2". The slash saves a redirect on GitHub Pages. */
export const address = (href: string) => BASE + href.replace(/^([^?#]*[^/?#])(?=[?#]|$)/, "$1/");
const appPath = () => location.pathname.slice(BASE.length).replace(/\/+$/, "") || "/";

class Redirect extends Error {
  constructor(readonly to: string) {
    super(`redirect ${to}`);
  }
}
class Missing extends Error {}
export const redirect = (to: string): never => {
  throw new Redirect(to);
};
export const notFound = (): never => {
  throw new Missing("not found");
};

interface View {
  path: string;
  tree: ReactNode;
}
let view: View = { path: "/", tree: null };
let shown = ""; // path and query on screen
let latest = 0;
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

export const usePathname = () => useSyncExternalStore(subscribe, () => view.path);
const router = { refresh: () => void show() };
export const useRouter = () => router;

/** Call server components until something the browser can render comes out. */
async function resolve(node: ReactNode): Promise<ReactNode> {
  while (isValidElement(node) && typeof node.type === "function" && node.type.constructor.name === "AsyncFunction") {
    const { type, props } = node as ReactElement<Props>;
    node = await (type as ServerComponent)(props);
  }
  return node;
}

/** First visit: the board on a wide screen, a learner's day on a phone. After that "/" is the sign-in sheet. */
function opening(path: string): void {
  if (path === "/" && !location.search && session.read() === null) redirect(matchMedia("(max-width: 767px)").matches ? "/learn" : "/instructor");
}

async function build(path: string): Promise<{ tree: ReactNode; title?: string }> {
  opening(path);
  const found = match(path);
  if (!found) return notFound();
  const around = Object.keys(layouts).filter((l) => found.file.startsWith(l.replace("layout.tsx", "")));
  const [page, ...frames] = await Promise.all([pages[found.file](), ...around.map((l) => layouts[l]())]);
  const props = { params: Promise.resolve(found.params), searchParams: Promise.resolve(Object.fromEntries(new URLSearchParams(location.search))) };
  return withStore(async () => {
    // The same one-tap sign-in the server gives someone who follows a link (src/proxy.ts).
    const person = demoUserFor(path);
    if (person && !userFromToken(session.read() ?? undefined)) session.write(startSession(person).token);
    let tree: ReactNode = <Fragment key={path}>{await resolve(await page.default(props))}</Fragment>;
    for (const f of frames.reverse()) tree = await resolve(await f.default({ children: tree }));
    return { tree, title: (page.metadata ?? (await page.generateMetadata?.(props)))?.title };
  });
}

/** Work out the page at the current address and put it on screen. */
async function show({ top = false } = {}): Promise<void> {
  const turn = ++latest;
  const path = appPath();
  const from = path + location.search;
  let next: { tree: ReactNode; title?: string };
  try {
    next = await build(path);
  } catch (e) {
    if (turn !== latest) return;
    if (e instanceof Redirect) return go(e.to, true);
    if (!(e instanceof Missing)) console.error(e);
    next = { tree: e instanceof Missing ? <NotFoundPage /> : <Failed error={e as Error} reset={router.refresh} /> };
  }
  if (turn !== latest) return;
  const { default: plain, template } = site.title as { default: string; template: string };
  document.title = next.title ? template.replace("%s", next.title) : plain;
  const fresh = from !== shown;
  shown = from;
  view = { path, tree: next.tree };
  listeners.forEach((l) => l());
  if (!fresh) return;
  await new Promise((r) => setTimeout(r)); // let React put it on the page
  if (location.hash) location.replace(location.hash);
  else if (top) scrollTo(0, 0);
}

export async function go(href: string, replace = false): Promise<void> {
  history[replace ? "replaceState" : "pushState"](null, "", address(href));
  await show({ top: true });
}

class Guard extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };
  static getDerivedStateFromError = (error: Error) => ({ error });
  override render() {
    return this.state.error ? <Failed error={this.state.error} reset={() => this.setState({ error: null })} /> : this.props.children;
  }
}

export function App() {
  const { path, tree } = useSyncExternalStore(subscribe, () => view);
  return <Guard key={path.split("/")[1]}>{tree}</Guard>;
}

export async function start(): Promise<void> {
  // One spelling per page, whether the address was opened from the network or offline.
  history.replaceState(null, "", address(appPath()) + location.search + location.hash);
  addEventListener("popstate", () => {
    // Links within a page also land here; only a change of page needs work.
    if (appPath() + location.search !== shown) void show();
  });
  await show();
}
