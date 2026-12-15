import { useEffect, useRef, useState } from "react";
import appIcon from "../app-icon.png";

function GithubMark({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.56.1.76-.24.76-.54v-2.1c-3.1.67-3.76-1.32-3.76-1.32-.5-1.29-1.24-1.63-1.24-1.63-1.01-.69.08-.68.08-.68 1.12.08 1.71 1.15 1.71 1.15 1 1.7 2.62 1.21 3.26.93.1-.72.39-1.21.71-1.49-2.48-.28-5.09-1.24-5.09-5.52 0-1.22.44-2.22 1.15-3-.12-.28-.5-1.42.11-2.96 0 0 .94-.3 3.05 1.15a10.6 10.6 0 0 1 5.55 0c2.11-1.45 3.05-1.15 3.05-1.15.61 1.54.23 2.68.11 2.96.72.78 1.15 1.78 1.15 3 0 4.29-2.61 5.23-5.1 5.51.4.35.76 1.03.76 2.08v3.07c0 .3.2.65.77.54A11.1 11.1 0 0 0 12 .9Z" />
    </svg>
  );
}
import { AppWindow, BookOpen, CalendarDays, CheckCircle2, Download, House, Mail, Moon, Sparkles, Sun } from "lucide-react";
import { Button, ToggleButton } from "@/components/expressive/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/expressive/card";
import { Tab, Tabs, TabsList, TabsPanel } from "@/components/expressive/tabs";
import { NavigationBar, NavigationBarItem } from "@/components/expressive/navigation-bar";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger
} from "@/components/expressive/sidebar";

type Platform = "ios" | "mac" | "windows";
type DetectedPlatform = Platform | "unsupported" | "detecting";
type Architecture = "arm64" | "x64" | null;

type DeviceInfo = {
  platform: DetectedPlatform;
  architecture: Architecture;
  architectureLabel: string | null;
};

type ReleaseAsset = {
  name: string;
  browser_download_url: string;
};

type ReleaseInfo = {
  tag: string;
  mac: string;
  windows: Partial<Record<Exclude<Architecture, null>, string>>;
};

type NavigatorWithArchitecture = Navigator & {
  userAgentData?: {
    platform?: string;
    architecture?: string;
    bitness?: string;
    getHighEntropyValues?: (hints: string[]) => Promise<{
      architecture?: string;
      bitness?: string;
      platform?: string;
    }>;
  };
};

const TESTFLIGHT_URL = "https://testflight.apple.com/join/dGW2DnVv";
const MAC_RELEASES = "https://github.com/tling0001/classwire-swiftui-for-schoology/releases/latest";
const WINDOWS_RELEASES = "https://github.com/tling0001/classwire-winui-for-schoology/releases/latest";

function architectureFrom(value?: string, bitness?: string): Architecture {
  const architecture = (value ?? "").toLowerCase();
  if (architecture.includes("arm")) return "arm64";
  if (architecture.includes("x86") || architecture.includes("amd")) {
    return bitness === "32" ? null : "x64";
  }
  return null;
}

async function detectDevice(): Promise<DeviceInfo> {
  const nav = navigator as NavigatorWithArchitecture;
  const ua = navigator.userAgent.toLowerCase();
  const platformHint = (nav.userAgentData?.platform || navigator.platform || "").toLowerCase();
  let architecture = architectureFrom(nav.userAgentData?.architecture, nav.userAgentData?.bitness);

  if (nav.userAgentData?.getHighEntropyValues) {
    try {
      const details = await nav.userAgentData.getHighEntropyValues(["architecture", "bitness", "platform"]);
      architecture = architectureFrom(details.architecture, details.bitness) ?? architecture;
    } catch {
      // Browser privacy settings can block architecture hints; manual choices remain available.
    }
  }

  // iPadOS can identify itself as macOS when "Request Desktop Website" is enabled.
  // Safari still exposes multiple touch points, unlike a Mac.
  const reportsMacPlatform = /mac/.test(platformHint) || /macintosh/.test(ua);
  const isIPad =
    /ipad/.test(ua) ||
    (reportsMacPlatform && navigator.maxTouchPoints > 1);

  if (isIPad || /iphone|ipod/.test(ua)) {
    return { platform: "ios", architecture: null, architectureLabel: null };
  }
  if (/windows/.test(platformHint) || /windows nt/.test(ua)) {
    return {
      platform: "windows",
      architecture,
      architectureLabel: architecture === "arm64" ? "ARM64" : architecture === "x64" ? "x64" : null
    };
  }
  if (/mac/.test(platformHint) || /macintosh|mac os x/.test(ua)) {
    return {
      platform: "mac",
      architecture,
      architectureLabel: architecture === "arm64" ? "Apple silicon · ARM64" : architecture === "x64" ? "Intel · x64" : null
    };
  }
  return { platform: "unsupported", architecture: null, architectureLabel: null };
}

async function fetchReleaseInfo(): Promise<ReleaseInfo> {
  const [macResponse, windowsResponse] = await Promise.all([
    fetch("https://api.github.com/repos/tling0001/classwire-swiftui-for-schoology/releases/latest", {
      headers: { Accept: "application/vnd.github+json" }
    }),
    fetch("https://api.github.com/repos/tling0001/classwire-winui-for-schoology/releases/latest", {
      headers: { Accept: "application/vnd.github+json" }
    })
  ]);

  const macRelease = macResponse.ok
    ? await macResponse.json() as { tag_name: string; assets: ReleaseAsset[] }
    : null;
  const windowsRelease = windowsResponse.ok
    ? await windowsResponse.json() as { tag_name: string; assets: ReleaseAsset[] }
    : null;

  const macAsset = macRelease?.assets.find((asset) => asset.name.toLowerCase().endsWith(".dmg"));
  const armAsset = windowsRelease?.assets.find((asset) => /-arm64-setup\.exe$/i.test(asset.name));
  const x64Asset = windowsRelease?.assets.find((asset) => /-x64-setup\.exe$/i.test(asset.name));

  return {
    tag: windowsRelease?.tag_name || macRelease?.tag_name || "Latest",
    mac: macAsset?.browser_download_url ?? MAC_RELEASES,
    windows: {
      ...(armAsset ? { arm64: armAsset.browser_download_url } : {}),
      ...(x64Asset ? { x64: x64Asset.browser_download_url } : {})
    }
  };
}

const features = [
  {
    icon: BookOpen,
    title: "Courses & materials",
    description: "Keep course spaces, resources, and learning materials close at hand."
  },
  {
    icon: CheckCircle2,
    title: "Assignments & grades",
    description: "Review assignment details, track due dates, and follow your grade progress."
  },
  {
    icon: CalendarDays,
    title: "Calendar & upcoming",
    description: "See what is coming up across your courses and Schoology account."
  },
  {
    icon: Mail,
    title: "Messages & updates",
    description: "Stay connected with conversations, notifications, and requests."
  },
  {
    icon: AppWindow,
    title: "Native-feeling apps",
    description: "Purpose-built experiences for Apple platforms and Windows."
  },
  {
    icon: Sparkles,
    title: "ClassWire AI",
    description: "AI assistance designed to help make sense of your learning context."
  }
];

export default function App() {
  const [device, setDevice] = useState<DeviceInfo>({
    platform: "detecting",
    architecture: null,
    architectureLabel: null
  });
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>("ios");
  const [windowsArchitecture, setWindowsArchitecture] = useState<Architecture>(null);
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [releaseError, setReleaseError] = useState(false);
  const [dark, setDark] = useState(false);
  const [activeSection, setActiveSection] = useState("home");
  const mainScrollRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const title = "ClassWire — Schoology companion for iPhone, iPad, Mac & Windows";
    const description =
      "ClassWire is an independent Schoology companion for iPhone, iPad, Mac, and Windows. Access courses, learning materials, assignments, grades, calendars, messages, and AI-powered learning assistance in apps designed for your devices.";
    document.title = title;

    const setMeta = (key: string, value: string, attribute: "name" | "property" = "name") => {
      let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
      if (!element) {
        element = document.createElement("meta");
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }
      element.content = value;
    };

    setMeta("description", description);
    setMeta("robots", "index, follow, max-image-preview:large");
    setMeta("googlebot", "index, follow, max-image-preview:large");
    setMeta("og:type", "website", "property");
    setMeta("og:site_name", "ClassWire", "property");
    setMeta("og:title", title, "property");
    setMeta("og:description", description, "property");
    setMeta("og:url", "https://classwire.github.io/", "property");
    setMeta("og:image", "https://classwire.github.io/app-icon.png", "property");
    setMeta("twitter:card", "summary", "name");
    setMeta("twitter:title", title);
    setMeta("twitter:description", description);
    setMeta("twitter:image", "https://classwire.github.io/app-icon.png");

    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = "https://classwire.github.io/";

    for (const rel of ["icon", "apple-touch-icon"]) {
      let icon = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
      if (!icon) {
        icon = document.createElement("link");
        icon.rel = rel;
        document.head.appendChild(icon);
      }
      icon.href = appIcon;
    }

    const structuredData = {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "ClassWire",
      applicationCategory: "EducationalApplication",
      operatingSystem: "iOS, iPadOS, macOS, Windows",
      url: "https://classwire.github.io/",
      image: "https://classwire.github.io/app-icon.png",
      description,
      softwareHelp: "https://github.com/ClassWire"
    };
    let jsonLd = document.getElementById("classwire-structured-data");
    if (!jsonLd) {
      jsonLd = document.createElement("script");
      jsonLd.id = "classwire-structured-data";
      jsonLd.setAttribute("type", "application/ld+json");
      document.head.appendChild(jsonLd);
    }
    jsonLd.textContent = JSON.stringify(structuredData);
  }, []);

  useEffect(() => {
    let active = true;
    void detectDevice().then((result) => {
      if (!active) return;
      setDevice(result);
      if (result.platform !== "unsupported" && result.platform !== "detecting") {
        setSelectedPlatform(result.platform);
      }
      if (result.platform === "windows") setWindowsArchitecture(result.architecture);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const scrollContainer = mainScrollRef.current;
    if (!scrollContainer) return;

    const sectionIds = ["home", "features", "download"];
    const updateActiveSection = () => {
      const bounds = scrollContainer.getBoundingClientRect();
      const marker = bounds.top + Math.min(scrollContainer.clientHeight * 0.36, 280);
      let current = "home";
      for (const id of sectionIds) {
        const section = document.getElementById(id);
        if (section && section.getBoundingClientRect().top <= marker) current = id;
      }
      if (scrollContainer.scrollTop + scrollContainer.clientHeight >= scrollContainer.scrollHeight - 8) {
        current = "download";
      }
      setActiveSection(current);
    };
    const handleHashChange = () => {
      const hash = window.location.hash.slice(1);
      if (sectionIds.includes(hash)) setActiveSection(hash);
      requestAnimationFrame(updateActiveSection);
    };

    updateActiveSection();
    scrollContainer.addEventListener("scroll", updateActiveSection, { passive: true });
    window.addEventListener("hashchange", handleHashChange);
    return () => {
      scrollContainer.removeEventListener("scroll", updateActiveSection);
      window.removeEventListener("hashchange", handleHashChange);
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchReleaseInfo()
      .then((result) => { if (active) setRelease(result); })
      .catch(() => { if (active) setReleaseError(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("classwire-theme");
    const isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", isDark ? "#17151d" : "#f5f2fb");
  }, []);

  function toggleTheme() {
    setDark((current) => {
      const next = !current;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("classwire-theme", next ? "dark" : "light");
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next ? "#17151d" : "#f5f2fb");
      return next;
    });
  }

  const detectedLabel =
    device.platform === "ios" ? "iPhone or iPad" :
    device.platform === "mac" ? `macOS${device.architectureLabel ? ` · ${device.architectureLabel}` : ""}` :
    device.platform === "windows" ? `Windows${device.architectureLabel ? ` · ${device.architectureLabel}` : ""}` :
    device.platform === "unsupported" ? "Unsupported device" : "Detecting device";

  return (
    <SidebarProvider
      defaultOpen
      storageKey="classwire:website-sidebar"
      keyboardShortcut="b"
      width="17rem"
      collapsedWidth="5rem"
      className="h-svh min-h-0 overflow-hidden bg-background text-on-background"
    >
      <Sidebar collapsible="icon" variant="inset" aria-label="ClassWire website" className="!sticky !top-0 !h-svh self-start [@media(orientation:portrait)]:hidden">
        <SidebarHeader className="px-4 py-5">
          <a href="#home" className="flex min-w-0 items-center gap-3 text-title-large font-bold tracking-tight text-on-surface no-underline">
            <img src={appIcon} alt="" className="size-10 shrink-0 rounded-shape-large object-cover" />
            <span className="truncate group-data-[collapsible=icon]/sidebar:hidden">ClassWire</span>
          </a>
        </SidebarHeader>
        <SidebarContent aria-label="Website navigation">
          <SidebarGroup label="Explore">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton href="#home" icon={<House aria-hidden="true" />} activeIcon={<House aria-hidden="true" fill="currentColor" />} active={activeSection === "home"} onClick={() => setActiveSection("home")}>Home</SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton href="#features" icon={<BookOpen aria-hidden="true" />} active={activeSection === "features"} onClick={() => setActiveSection("features")}>Features</SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton href="#download" icon={<Download aria-hidden="true" />} active={activeSection === "download"} onClick={() => setActiveSection("download")}>Download</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
          <SidebarGroup label="Community">
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton href="https://github.com/ClassWire" icon={<GithubMark />}>GitHub</SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter>
          <p className="px-2 text-label-small text-on-surface-variant group-data-[collapsible=icon]/sidebar:hidden">An independent Schoology companion</p>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="flex h-svh min-h-0 min-w-0 flex-col overflow-hidden bg-background md:h-[calc(100svh-1rem)]">
        <header className="relative z-20 shrink-0 border-b border-outline-variant/60 bg-background/90 backdrop-blur-xl">
          <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-7 lg:px-10">
            <div className="flex min-w-0 items-center gap-3">
              <SidebarTrigger className="[@media(orientation:portrait)]:hidden" aria-label="Toggle navigation sidebar" />
              <span className="flex min-w-0 items-center gap-2 text-title-medium font-semibold text-on-surface md:hidden"><img src={appIcon} alt="" aria-hidden="true" className="size-8 shrink-0 rounded-shape-medium object-cover" />ClassWire</span>
            </div>
            <Button variant="standard" size="icon-sm" onClick={toggleTheme} aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}>
              {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
            </Button>
          </div>
        </header>

        <main ref={mainScrollRef} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain scroll-smooth motion-reduce:scroll-auto">
        <div className="mx-auto w-full max-w-7xl px-4 pb-28 sm:px-7 sm:pb-20 lg:px-10">
        <section id="home" className="relative isolate mt-5 scroll-mt-24 overflow-hidden rounded-shape-extra-large bg-primary-container text-on-primary-container dark:bg-surface-container dark:text-on-surface sm:mt-8 lg:grid lg:min-h-[34rem] lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div className="pointer-events-none absolute -right-28 -top-36 -z-10 size-[28rem] rounded-full bg-secondary-container/70 blur-3xl dark:bg-surface-container-high/70" />
          <div className="px-6 py-10 sm:px-10 sm:py-14 lg:px-14 lg:py-16">
            <div className="mb-5 inline-flex items-center gap-2 rounded-pill bg-surface-container-high px-4 py-2 text-label-medium text-on-surface">
              <span className="size-2 rounded-full bg-tertiary" />
              Your Schoology companion
            </div>
            <h1 className="max-w-3xl text-display-small font-bold leading-[1.02] tracking-tight sm:text-display-large">
              Schoology,
              <span className="block text-on-primary-container dark:text-on-surface">made yours.</span>
            </h1>
            <p className="mt-6 max-w-xl text-body-large text-on-primary-container dark:text-on-surface-variant">
              A more natural way to stay on top of school. ClassWire brings your courses,
              assignments, grades, calendar, and conversations into apps designed for your devices.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button size="sm" render={<a href="#download" />} nativeButton={false}>
                Find your download <Download aria-hidden="true" size={18} />
              </Button>
              <Button variant="outlined" size="sm" render={<a href="#features" />} nativeButton={false}>
                Explore features
              </Button>
            </div>
            <p className="mt-4 text-label-small text-on-primary-container dark:text-on-surface-variant">
              iPhone · iPad · Mac · Windows
            </p>
          </div>

          <div className="flex items-center justify-center px-5 pb-9 sm:px-10 lg:px-5 lg:py-12">
            <Card variant="elevated" shape="extra-large" className="w-full max-w-md border border-outline-variant/60 bg-surface-container-low text-on-surface shadow-elevation-3">
              <CardHeader className="flex-row items-center justify-between">
                <div>
                  <p className="text-label-medium text-on-surface-variant">YOUR SCHOOL DAY</p>
                  <CardTitle className="mt-1">ClassWire</CardTitle>
                </div>
                <span className="rounded-pill bg-secondary-container px-3 py-1 text-label-small text-on-secondary-container">OVERVIEW</span>
              </CardHeader>
              <CardContent>
                <p className="text-headline-medium font-bold">Good morning <span aria-hidden="true">👋</span></p>
                <p className="mt-1 text-body-small text-on-surface-variant">Here is what is happening today.</p>
                <div className="mt-5 rounded-shape-large border border-outline-variant/50 bg-surface-container p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-label-large font-semibold">Overall progress</span>
                    <span className="text-headline-medium font-bold text-primary">A−</span>
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-container-highest">
                    <div className="h-full w-[86%] rounded-pill bg-primary" />
                  </div>
                </div>
                <div className="mt-5 space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container"><CheckCircle2 aria-hidden="true" /></span>
                    <div className="min-w-0"><p className="text-label-large font-semibold">History reflection</p><p className="text-body-small text-on-surface-variant">World History · Completed</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-shape-medium bg-secondary-container text-on-secondary-container"><BookOpen aria-hidden="true" /></span>
                    <div className="min-w-0"><p className="text-label-large font-semibold">Algebra practice</p><p className="text-body-small text-on-surface-variant">Mathematics · Due tomorrow</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-shape-medium bg-primary-container text-on-primary-container"><CalendarDays aria-hidden="true" /></span>
                    <div className="min-w-0"><p className="text-label-large font-semibold">Biology lab</p><p className="text-body-small text-on-surface-variant">Science · 2:30 PM</p></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-label-large font-bold uppercase tracking-[0.16em] text-primary">Made for your workflow</p>
            <h2 className="mt-3 text-headline-large font-bold tracking-tight sm:text-display-small">Everything in its place.</h2>
            <p className="mx-auto mt-4 max-w-2xl text-body-large text-on-surface-variant">
              Spend less time navigating and more time focused on what matters.
              ClassWire brings everyday Schoology tasks into a cohesive experience.
            </p>
          </div>
          <div className="mt-9 grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} variant="outlined" shape="large" className="h-full min-h-44">
                <CardHeader leading={<span className="grid size-11 place-items-center rounded-shape-medium bg-secondary-container text-on-secondary-container"><feature.icon aria-hidden="true" size={22} /></span>}>
                  <CardTitle>{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="download" className="scroll-mt-24">
          <Card variant="filled" shape="extra-large" className="overflow-visible">
            <CardHeader className="px-5 pt-6 sm:px-8 sm:pt-8">
              <p className="text-label-large font-bold uppercase tracking-[0.16em] text-primary">Get started</p>
              <CardTitle className="text-headline-large sm:text-display-small">Get ClassWire for your device.</CardTitle>
              <CardDescription className="max-w-2xl text-body-medium">
                We selected a platform based on your browser. You can always switch platforms below if detection is incorrect or you are downloading for another device.
              </CardDescription>
              <div className="mt-2 inline-flex w-fit items-center gap-2 rounded-pill bg-surface-container-high px-4 py-2 text-label-medium text-on-surface">
                <span className={device.platform === "unsupported" ? "size-2 rounded-full bg-error" : "size-2 rounded-full bg-tertiary"} />
                {device.platform === "unsupported" ? "This device is not supported" : `Detected: ${detectedLabel}`}
              </div>
            </CardHeader>

            <CardContent className="px-5 pb-6 sm:px-8 sm:pb-8">
              {device.platform === "unsupported" && (
                <p className="mb-5 max-w-2xl text-body-medium text-on-surface-variant">
                  ClassWire does not have an app for this device, but you can choose a supported platform to download for another device.
                </p>
              )}

              <Tabs value={selectedPlatform} onValueChange={(value) => setSelectedPlatform(value as Platform)}>
                <TabsList variant="segmented" scrollable className="w-full sm:w-fit" aria-label="Choose a download platform">
                  <Tab value="ios">iPhone & iPad</Tab>
                  <Tab value="mac">macOS</Tab>
                  <Tab value="windows">Windows</Tab>
                </TabsList>

                <TabsPanel value="ios">
                  <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div className="max-w-2xl">
                      <p className="text-title-large font-semibold text-on-surface">ClassWire for iPhone & iPad</p>
                      <p className="mt-2 text-body-medium text-on-surface-variant">
                        Join the beta through Apple TestFlight. The same beta is available on compatible iPhone and iPad devices.
                      </p>
                    </div>
                    <Button size="sm" render={<a href={TESTFLIGHT_URL} />} nativeButton={false}>
                      Join TestFlight <Download aria-hidden="true" size={18} />
                    </Button>
                  </div>
                </TabsPanel>

                <TabsPanel value="mac">
                  <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
                    <div className="max-w-2xl">
                      <p className="text-title-large font-semibold text-on-surface">ClassWire for macOS</p>
                      <p className="mt-2 text-body-medium text-on-surface-variant">
                        The SwiftUI app is distributed as a universal DMG for Apple silicon (ARM64) and Intel (x64).
                        {device.platform === "mac" && device.architectureLabel ? ` Your browser reports ${device.architectureLabel}.` : ""}
                      </p>
                    </div>
                    <Button size="sm" render={<a href={release?.mac ?? MAC_RELEASES} />} nativeButton={false}>
                      Download for Mac <Download aria-hidden="true" size={18} />
                    </Button>
                  </div>
                </TabsPanel>

                <TabsPanel value="windows">
                  <div className="mt-6">
                    <div className="max-w-2xl">
                      <p className="text-title-large font-semibold text-on-surface">ClassWire for Windows</p>
                      <p className="mt-2 text-body-medium text-on-surface-variant">
                        Choose the installer that matches the processor in the Windows device you are installing on. If you are unsure, check Settings → System → About → System type.
                      </p>
                    </div>
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                      <ToggleButton
                        size="sm"
                        variant="tonal"
                        pressed={windowsArchitecture === "arm64"}
                        onPressedChange={(pressed) => pressed && setWindowsArchitecture("arm64")}
                      >
                        ARM64
                      </ToggleButton>
                      <ToggleButton
                        size="sm"
                        variant="tonal"
                        pressed={windowsArchitecture === "x64"}
                        onPressedChange={(pressed) => pressed && setWindowsArchitecture("x64")}
                      >
                        x64
                      </ToggleButton>
                    </div>
                    {!windowsArchitecture ? (
                      <p className="mt-3 text-body-small text-on-surface-variant">
                        {device.platform === "windows"
                          ? "We could not identify your processor. Select ARM64 or x64."
                          : "Select ARM64 or x64 for the Windows device you are downloading for."}
                      </p>
                    ) : (
                      <div className="mt-4 flex flex-wrap items-center gap-3">
                        <Button
                          size="sm"
                          render={<a href={release?.windows[windowsArchitecture] ?? WINDOWS_RELEASES} />}
                          nativeButton={false}
                        >
                          Download Windows {windowsArchitecture.toUpperCase()} <Download aria-hidden="true" size={18} />
                        </Button>
                        <span className="text-body-small text-on-surface-variant">
                          {windowsArchitecture === "arm64" ? "For ARM-based Windows PCs" : "For Intel and AMD 64-bit PCs"}
                        </span>
                      </div>
                    )}
                    <div className="mt-5 border-t border-outline-variant pt-4">
                      <p className="text-body-small text-on-surface-variant">
                        <a className="font-medium text-primary underline underline-offset-4" href={WINDOWS_RELEASES}>View all Windows releases and installers</a>
                      </p>
                    </div>
                  </div>
                </TabsPanel>
              </Tabs>

              <div className="mt-7 flex flex-col gap-2 border-t border-outline-variant pt-4 text-body-small text-on-surface-variant sm:flex-row sm:items-center sm:justify-between">
                <span aria-live="polite">
                  {release
                    ? `Latest release: ${release.tag}`
                    : releaseError
                      ? "Release details are temporarily unavailable. The links above will open the release pages."
                      : "Checking the latest release assets…"}
                </span>
                <a className="inline-flex items-center gap-1 font-medium text-primary underline underline-offset-4" href="https://github.com/ClassWire">Explore ClassWire on GitHub <GithubMark size={16} /></a>
              </div>
            </CardContent>
          </Card>
        </section>
        </div>

      <NavigationBar
        variant="floating"
        layout="horizontal"
        labels="selected"
        aria-label="Website navigation"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto hidden w-fit max-w-[calc(100%-1.5rem)] [@media(orientation:portrait)]:flex"
      >
        <NavigationBarItem render={<a href="#home" onClick={() => setActiveSection("home")} />} icon={<House aria-hidden="true" />} activeIcon={<House aria-hidden="true" fill="currentColor" />} label="Home" active={activeSection === "home"} />
        <NavigationBarItem render={<a href="#features" onClick={() => setActiveSection("features")} />} icon={<BookOpen aria-hidden="true" />} label="Features" active={activeSection === "features"} />
        <NavigationBarItem render={<a href="#download" onClick={() => setActiveSection("download")} />} icon={<Download aria-hidden="true" />} label="Download" active={activeSection === "download"} />
        <NavigationBarItem render={<a href="https://github.com/ClassWire" />} icon={<GithubMark />} label="GitHub" />
      </NavigationBar>

        <footer className="border-t border-outline-variant">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-7 text-body-small text-on-surface-variant sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-10">
            <span>© {new Date().getFullYear()} ClassWire. An independent Schoology companion.</span>
            <a className="text-on-surface-variant no-underline hover:text-on-surface" href="https://github.com/ClassWire">ClassWire on GitHub ↗</a>
          </div>
        </footer>
      </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
