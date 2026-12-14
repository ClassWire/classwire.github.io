import { useEffect, useMemo, useState } from "react";
import { Button, ToggleButton } from "@/components/expressive/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/expressive/card";

type Platform = "ios" | "mac" | "windows" | "unsupported" | "detecting";
type Architecture = "arm64" | "x64" | null;
type DeviceInfo = {
  platform: Platform;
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

const TESTFLIGHT_URL = "https://testflight.apple.com/join/dGW2DnVv";
const MAC_RELEASES = "https://github.com/tling0001/classwire-swiftui-for-schoology/releases/latest";
const WINDOWS_RELEASES = "https://github.com/tling0001/classwire-winui-for-schoology/releases/latest";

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
  let architecture: Architecture = architectureFrom(
    nav.userAgentData?.architecture,
    nav.userAgentData?.bitness
  );

  if (nav.userAgentData?.getHighEntropyValues) {
    try {
      const details = await nav.userAgentData.getHighEntropyValues([
        "architecture",
        "bitness",
        "platform"
      ]);
      architecture =
        architectureFrom(details.architecture, details.bitness) ?? architecture;
    } catch {
      // Keep the lower-entropy result and offer a manual architecture choice.
    }
  }

  const isIPad =
    /ipad/.test(ua) ||
    (platformHint === "macintel" && navigator.maxTouchPoints > 1);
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

  if (!macResponse.ok || !windowsResponse.ok) {
    throw new Error("GitHub Releases could not be reached.");
  }

  const [macRelease, windowsRelease] = await Promise.all([
    macResponse.json() as Promise<{ tag_name: string; assets: ReleaseAsset[] }>,
    windowsResponse.json() as Promise<{ tag_name: string; assets: ReleaseAsset[] }>
  ]);

  const macAsset = macRelease.assets.find((asset) => asset.name.toLowerCase().endsWith(".dmg"));
  const armAsset = windowsRelease.assets.find((asset) =>
    /-arm64-setup\.exe$/i.test(asset.name)
  );
  const x64Asset = windowsRelease.assets.find((asset) =>
    /-x64-setup\.exe$/i.test(asset.name)
  );

  return {
    tag: windowsRelease.tag_name || macRelease.tag_name || "Latest",
    mac: macAsset?.browser_download_url ?? MAC_RELEASES,
    windows: {
      ...(armAsset ? { arm64: armAsset.browser_download_url } : {}),
      ...(x64Asset ? { x64: x64Asset.browser_download_url } : {})
    }
  };
}

const features = [
  {
    icon: "▤",
    title: "Courses & materials",
    description: "Keep course spaces, resources, and learning materials close at hand."
  },
  {
    icon: "✓",
    title: "Assignments & grades",
    description: "Review assignment details, track due dates, and follow your grade progress."
  },
  {
    icon: "▦",
    title: "Calendar & upcoming",
    description: "See what is coming up across your courses and Schoology account."
  },
  {
    icon: "✉",
    title: "Messages & updates",
    description: "Stay connected with conversations, notifications, and requests."
  },
  {
    icon: "⌘",
    title: "Native-feeling apps",
    description: "Purpose-built experiences for Apple platforms and Windows."
  },
  {
    icon: "✦",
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
  const [windowsArchitecture, setWindowsArchitecture] = useState<Architecture>(null);
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [releaseError, setReleaseError] = useState(false);
  const [dark, setDark] = useState(false);

  useEffect(() => {
    let active = true;
    void detectDevice().then((result) => {
      if (!active) return;
      setDevice(result);
      if (result.platform === "windows") {
        setWindowsArchitecture(result.architecture);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    void fetchReleaseInfo()
      .then((result) => {
        if (active) setRelease(result);
      })
      .catch(() => {
        if (active) setReleaseError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const saved = window.localStorage.getItem("classwire-theme");
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const isDark = saved ? saved === "dark" : prefersDark;
    setDark(isDark);
    document.documentElement.classList.toggle("dark", isDark);
  }, []);

  const windowsDownload = useMemo(() => {
    if (!windowsArchitecture) return null;
    return release?.windows[windowsArchitecture] ?? WINDOWS_RELEASES;
  }, [release, windowsArchitecture]);

  function toggleTheme() {
    setDark((current) => {
      const next = !current;
      document.documentElement.classList.toggle("dark", next);
      window.localStorage.setItem("classwire-theme", next ? "dark" : "light");
      document.querySelector('meta[name="theme-color"]')?.setAttribute(
        "content",
        next ? "#17151d" : "#f5f2fb"
      );
      return next;
    });
  }

  const primaryDownload =
    device.platform === "ios"
      ? TESTFLIGHT_URL
      : device.platform === "mac"
        ? release?.mac ?? MAC_RELEASES
        : device.platform === "windows"
          ? windowsDownload
          : null;

  const primaryLabel =
    device.platform === "ios"
      ? "Join TestFlight"
      : device.platform === "mac"
        ? "Download for Mac"
        : device.platform === "windows"
          ? windowsArchitecture
            ? `Download Windows ${windowsArchitecture.toUpperCase()}`
            : "Choose your Windows architecture"
          : "Download ClassWire";

  return (
    <div className="min-h-screen bg-background text-on-background">
      <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 sm:px-8">
        <a href="#" className="flex items-center gap-3 text-title-large font-bold tracking-tight text-on-surface no-underline">
          <span className="grid size-10 place-items-center rounded-shape-large bg-primary text-title-large font-extrabold text-on-primary">C</span>
          ClassWire
        </a>
        <nav className="flex items-center gap-3 sm:gap-7" aria-label="Main navigation">
          <a href="#features" className="hidden text-label-large text-on-surface-variant no-underline hover:text-on-surface sm:inline">Features</a>
          <a href="#download" className="hidden text-label-large text-on-surface-variant no-underline hover:text-on-surface sm:inline">Download</a>
          <a href="https://github.com/ClassWire" className="hidden text-label-large text-on-surface-variant no-underline hover:text-on-surface sm:inline">GitHub</a>
          <Button variant="tonal" size="sm" onClick={toggleTheme} aria-label="Toggle color theme">
            {dark ? "☾ Dark" : "☼ Light"}
          </Button>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-7xl px-5 pb-16 sm:px-8">
        <section className="relative isolate overflow-hidden rounded-shape-extra-large bg-primary-container px-7 py-12 text-on-primary-container sm:px-12 sm:py-16 lg:grid lg:grid-cols-[1.15fr_0.85fr] lg:items-center lg:gap-12 lg:px-16">
          <div className="pointer-events-none absolute -right-24 -top-32 -z-10 size-96 rounded-full bg-secondary-container/70 blur-2xl" />
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-pill bg-surface/70 px-4 py-2 text-label-medium text-on-surface">
              <span className="size-2 rounded-full bg-tertiary" />
              Your Schoology companion
            </div>
            <h1 className="max-w-3xl text-display-medium font-bold leading-[1.02] tracking-tight sm:text-display-large">
              Schoology,
              <span className="block text-primary">made yours.</span>
            </h1>
            <p className="mt-6 max-w-xl text-body-large text-on-surface-variant">
              A more natural way to stay on top of school. ClassWire brings your courses,
              assignments, grades, calendar, and conversations into apps designed for your devices.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                size="lg"
                disabled={!primaryDownload}
                render={primaryDownload ? <a href={primaryDownload} /> : undefined}
                nativeButton={!primaryDownload}
              >
                {device.platform === "detecting" ? "Detecting your device…" : primaryLabel}
                <span aria-hidden="true">↗</span>
              </Button>
              <Button variant="outlined" size="lg" render={<a href="#features" />} nativeButton={false}>
                Explore features
              </Button>
            </div>
            <p className="mt-4 text-label-small text-on-surface-variant">
              For iPhone, iPad, Mac, and Windows · Requires a Schoology account
            </p>
          </div>

          <div className="mt-12 flex min-h-72 items-center justify-center lg:mt-0">
            <Card variant="elevated" shape="extra-large" className="w-full max-w-sm rotate-2 bg-surface text-on-surface shadow-elevation-3">
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>ClassWire</CardTitle>
                <span className="rounded-pill bg-secondary-container px-3 py-1 text-label-small text-on-secondary-container">MY SCHOOL</span>
              </CardHeader>
              <CardContent>
                <p className="text-headline-medium font-bold">Good morning 👋</p>
                <p className="mt-1 text-body-small text-on-surface-variant">Here is what is happening today.</p>
                <div className="mt-5 rounded-shape-large bg-surface-container-high p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-label-large font-semibold">Overall progress</span>
                    <span className="text-headline-medium font-bold text-primary">A−</span>
                  </div>
                  <p className="mt-1 text-body-small text-on-surface-variant">You are doing great this term.</p>
                  <div className="mt-3 h-2 overflow-hidden rounded-pill bg-surface-container-highest">
                    <div className="h-full w-[86%] rounded-pill bg-primary" />
                  </div>
                </div>
                <div className="mt-4 space-y-4">
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-shape-medium bg-tertiary-container text-on-tertiary-container">✓</span>
                    <div><p className="text-label-large font-semibold">History reflection</p><p className="text-body-small text-on-surface-variant">World History · Completed</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-shape-medium bg-secondary-container text-on-secondary-container">↗</span>
                    <div><p className="text-label-large font-semibold">Algebra practice</p><p className="text-body-small text-on-surface-variant">Mathematics · Due tomorrow</p></div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="grid size-9 place-items-center rounded-shape-medium bg-primary-container text-on-primary-container">▦</span>
                    <div><p className="text-label-large font-semibold">Biology lab</p><p className="text-body-small text-on-surface-variant">Science · 2:30 PM</p></div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>

        <section id="features" className="py-20 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-label-large font-bold uppercase tracking-[0.16em] text-primary">Made for your workflow</p>
            <h2 className="mt-3 text-headline-large font-bold tracking-tight sm:text-display-small">Everything in its place.</h2>
            <p className="mt-4 text-body-large text-on-surface-variant">
              Spend less time navigating and more time focused on what matters.
              ClassWire brings everyday Schoology tasks into a cohesive experience.
            </p>
          </div>
          <div className="mt-9 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <Card key={feature.title} variant="outlined" shape="large" className="min-h-48">
                <CardHeader>
                  <span className="grid size-11 place-items-center rounded-shape-medium bg-secondary-container text-title-large text-on-secondary-container">
                    {feature.icon}
                  </span>
                  <CardTitle className="mt-3">{feature.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{feature.description}</CardDescription>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        <section id="download" className="grid gap-8 rounded-shape-extra-large bg-surface-container px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <p className="text-label-large font-bold uppercase tracking-[0.16em] text-primary">Get started</p>
            <h2 className="mt-3 text-headline-large font-bold tracking-tight sm:text-display-small">One ClassWire.<br />Your platform.</h2>
            {device.platform === "unsupported" ? (
              <p className="mt-4 max-w-md text-body-large text-on-surface-variant">
                ClassWire is not available for this device. Supported platforms are iPhone,
                iPad, Mac, and Windows.
              </p>
            ) : device.platform === "detecting" ? (
              <p className="mt-4 text-body-large text-on-surface-variant">Checking whether this device is supported…</p>
            ) : (
              <p className="mt-4 max-w-md text-body-large text-on-surface-variant">
                {device.platform === "ios"
                  ? "Install the iPhone and iPad beta through TestFlight."
                  : device.platform === "mac"
                    ? "The Mac download is a universal build for Apple silicon and Intel."
                    : "Choose the installer that matches your Windows processor."}
              </p>
            )}
            {device.platform !== "unsupported" && device.platform !== "detecting" && (
              <div className="mt-5 inline-flex items-center gap-2 rounded-pill bg-surface px-4 py-2 text-label-medium text-on-surface">
                <span className="size-2 rounded-full bg-tertiary" />
                {device.platform === "ios"
                  ? "Detected: iPhone or iPad"
                  : device.platform === "mac"
                    ? `Detected: macOS${device.architectureLabel ? ` · ${device.architectureLabel}` : ""}`
                    : `Detected: Windows${device.architectureLabel ? ` · ${device.architectureLabel}` : ""}`}
              </div>
            )}
            {device.platform === "windows" && (
              <div className="mt-6">
                <p className="mb-3 text-label-large font-semibold text-on-surface">Windows architecture</p>
                <div className="flex flex-wrap gap-2">
                  <ToggleButton
                    size="md"
                    variant="tonal"
                    pressed={windowsArchitecture === "arm64"}
                    onPressedChange={(pressed) => pressed && setWindowsArchitecture("arm64")}
                  >
                    ARM64
                  </ToggleButton>
                  <ToggleButton
                    size="md"
                    variant="tonal"
                    pressed={windowsArchitecture === "x64"}
                    onPressedChange={(pressed) => pressed && setWindowsArchitecture("x64")}
                  >
                    x64
                  </ToggleButton>
                </div>
                {!windowsArchitecture && (
                  <p className="mt-2 text-body-small text-on-surface-variant">
                    We could not identify the processor. Select ARM64 or x64 to continue.
                  </p>
                )}
              </div>
            )}
            <div className="mt-6">
              <Button
                size="lg"
                disabled={!primaryDownload}
                render={primaryDownload ? <a href={primaryDownload} /> : undefined}
                nativeButton={!primaryDownload}
              >
                {primaryLabel}
                <span aria-hidden="true">↗</span>
              </Button>
            </div>
            <p className="mt-3 text-body-small text-on-surface-variant" aria-live="polite">
              {release
                ? `Latest release: ${release.tag}`
                : releaseError
                  ? "Could not check release assets. The release page will open instead."
                  : "Checking the latest release…"}
            </p>
          </div>

          {device.platform === "unsupported" || device.platform === "detecting" ? null : (
            <div className="grid gap-3">
              {device.platform === "ios" && (
                <Card variant="outlined" shape="large">
                  <CardHeader>
                    <CardTitle>iPhone & iPad</CardTitle>
                    <CardDescription>TestFlight beta</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button render={<a href={TESTFLIGHT_URL} />} nativeButton={false} size="lg">
                      Join TestFlight <span aria-hidden="true">↗</span>
                    </Button>
                  </CardContent>
                </Card>
              )}
              {device.platform === "mac" && (
                <Card variant="outlined" shape="large">
                  <CardHeader>
                    <CardTitle>macOS</CardTitle>
                    <CardDescription>SwiftUI app · Universal DMG for ARM64 and x64</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button render={<a href={release?.mac ?? MAC_RELEASES} />} nativeButton={false} size="lg">
                      Download Mac installer <span aria-hidden="true">↗</span>
                    </Button>
                  </CardContent>
                </Card>
              )}
              {device.platform === "windows" && (
                <Card variant="outlined" shape="large">
                  <CardHeader>
                    <CardTitle>Windows</CardTitle>
                    <CardDescription>WinUI app · Choose the matching processor architecture</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-3">
                    <Button
                      variant={windowsArchitecture === "arm64" ? "filled" : "outlined"}
                      render={<a href={release?.windows.arm64 ?? WINDOWS_RELEASES} />}
                      nativeButton={false}
                      size="md"
                    >
                      ARM64 installer <span aria-hidden="true">↗</span>
                    </Button>
                    <Button
                      variant={windowsArchitecture === "x64" ? "filled" : "outlined"}
                      render={<a href={release?.windows.x64 ?? WINDOWS_RELEASES} />}
                      nativeButton={false}
                      size="md"
                    >
                      x64 installer <span aria-hidden="true">↗</span>
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="mx-auto flex w-full max-w-7xl flex-col gap-3 border-t border-outline-variant px-5 py-8 text-body-small text-on-surface-variant sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <span>© {new Date().getFullYear()} ClassWire. An independent Schoology companion.</span>
        <a className="text-on-surface-variant no-underline hover:text-on-surface" href="https://github.com/ClassWire">ClassWire on GitHub ↗</a>
      </footer>
    </div>
  );
}
