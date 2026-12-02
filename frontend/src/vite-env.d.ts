/// <reference types="vite/client" />

/** The one build-time variable this app needs. */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
