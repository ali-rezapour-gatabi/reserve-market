export const SESSION_COOKIE = "atlas_panel_session"
export const PANEL_PATH = "/panel"
export const PANEL_LOGIN_PATH = "/panel/login"

export function normalizeHost(host: string | null | undefined) {
  if (!host) {
    return ""
  }

  return host.split(":")[0].trim().toLowerCase().replace(/\.$/, "")
}

export function hostPort(host: string | null | undefined) {
  if (!host) {
    return ""
  }

  const index = host.lastIndexOf(":")

  return index > -1 ? host.slice(index) : ""
}

export function panelSubdomain() {
  return (process.env.PANEL_SUBDOMAIN ?? "panel").trim().toLowerCase()
}

function configuredPanelHosts() {
  return (process.env.PANEL_HOSTS ?? "")
    .split(",")
    .map((host) => normalizeHost(host))
    .filter(Boolean)
}

export function isPanelHost(host: string | null | undefined) {
  const hostname = normalizeHost(host)

  if (!hostname) {
    return false
  }

  if (configuredPanelHosts().includes(hostname)) {
    return true
  }

  const subdomain = panelSubdomain()

  return (
    hostname === `${subdomain}.localhost` ||
    hostname.startsWith(`${subdomain}.`)
  )
}

export function panelBasePath(host: string | null | undefined) {
  return isPanelHost(host) ? "" : PANEL_PATH
}

export function panelLoginPath(host: string | null | undefined) {
  return isPanelHost(host) ? "/login" : PANEL_LOGIN_PATH
}

export function toPanelInternalPath(pathname: string) {
  if (pathname === PANEL_PATH || pathname.startsWith(`${PANEL_PATH}/`)) {
    return pathname
  }

  return pathname === "/" ? PANEL_PATH : `${PANEL_PATH}${pathname}`
}

export function isPanelLoginPath(pathname: string) {
  return pathname === "/login" || pathname === PANEL_LOGIN_PATH
}

export function normalizePanelPathname(pathname: string) {
  if (pathname === PANEL_PATH) {
    return "/"
  }

  if (pathname.startsWith(`${PANEL_PATH}/`)) {
    return pathname.slice(PANEL_PATH.length)
  }

  return pathname
}

export function panelHostname(host: string | null | undefined) {
  const hostname = normalizeHost(host)

  if (!hostname || isPanelHost(hostname)) {
    return null
  }

  const subdomain = panelSubdomain()
  const port = hostPort(host)

  if (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "0.0.0.0"
  ) {
    return `${subdomain}.localhost${port}`
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    return null
  }

  return `${subdomain}.${hostname.replace(/^www\./, "")}${port}`
}

export function panelOrigin(host: string | null | undefined, protocol = "http") {
  const configured = process.env.PANEL_URL?.trim()

  if (configured) {
    return configured.replace(/\/$/, "")
  }

  const hostname = panelHostname(host)

  if (!hostname) {
    return null
  }

  return `${protocol}://${hostname}`
}

export function mainOrigin(host: string | null | undefined, protocol = "http") {
  const hostname = normalizeHost(host)
  const subdomain = panelSubdomain()

  if (hostname.startsWith(`${subdomain}.`)) {
    return `${protocol}://${hostname.slice(subdomain.length + 1)}${hostPort(host)}`
  }

  return `${protocol}://${hostname}${hostPort(host)}`
}
