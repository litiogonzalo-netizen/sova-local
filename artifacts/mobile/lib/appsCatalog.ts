/**
 * Catalog of common Android apps the local agent can open on the user's
 * behalf, plus the intent/deep-link scheme used to launch them. Only apps
 * that expose a public URL scheme or Android package can be opened this
 * way without a custom native automation layer — see
 * native-scaffold/README.md for what full cross-app control would require.
 */

export type AppEntry = {
  id: string;
  label: string;
  keywords: string[];
  androidPackage: string;
  scheme?: string;
};

export const APPS_CATALOG: AppEntry[] = [
  {
    id: "whatsapp",
    label: "WhatsApp",
    keywords: ["whatsapp", "wasap", "mensaje", "message"],
    androidPackage: "com.whatsapp",
    scheme: "whatsapp://send",
  },
  {
    id: "uber",
    label: "Uber",
    keywords: ["uber", "viaje", "ride", "taxi"],
    androidPackage: "com.ubercab",
    scheme: "uber://",
  },
  {
    id: "maps",
    label: "Google Maps",
    keywords: ["mapa", "maps", "ubicacion", "direcciones", "navegar"],
    androidPackage: "com.google.android.apps.maps",
    scheme: "geo:0,0?q=",
  },
  {
    id: "spotify",
    label: "Spotify",
    keywords: ["spotify", "musica", "cancion", "playlist"],
    androidPackage: "com.spotify.music",
    scheme: "spotify://",
  },
  {
    id: "instagram",
    label: "Instagram",
    keywords: ["instagram", "insta"],
    androidPackage: "com.instagram.android",
    scheme: "instagram://app",
  },
  {
    id: "gmail",
    label: "Gmail",
    keywords: ["gmail", "correo", "email"],
    androidPackage: "com.google.android.gm",
    scheme: "googlegmail://",
  },
  {
    id: "phone",
    label: "Teléfono",
    keywords: ["llamar", "llamada", "call", "telefono"],
    androidPackage: "com.android.dialer",
    scheme: "tel:",
  },
  {
    id: "camera",
    label: "Cámara",
    keywords: ["camara", "foto", "photo", "picture"],
    androidPackage: "com.android.camera",
  },
  {
    id: "browser",
    label: "Navegador",
    keywords: ["buscar", "google", "internet", "web", "navegador", "pedir", "ordenar", "comprar"],
    androidPackage: "com.android.chrome",
    scheme: "https://www.google.com/search?q=",
  },
  {
    id: "youtube",
    label: "YouTube",
    keywords: ["youtube", "video"],
    androidPackage: "com.google.android.youtube",
    scheme: "vnd.youtube://",
  },
];

export function findAppByKeywords(text: string): AppEntry | undefined {
  const lower = text.toLowerCase();
  return APPS_CATALOG.find((app) => app.keywords.some((k) => lower.includes(k)));
}
