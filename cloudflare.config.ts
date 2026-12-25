import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'berlin-trams',
    compatibilityDate: '2026-12-25',
    domains: ['tram.christianrotzoll.com'],
    workersDev: false,
    previewUrls: false,
  },
})
