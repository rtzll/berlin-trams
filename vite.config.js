import { defineConfig } from 'vite'
import { prepareFleet } from './studio/build.js'

export default defineConfig(async ({ isPreview }) => {
  if (!isPreview) await prepareFleet()
  return { build: { rolldownOptions: { input: ['index.html', 'review.html'] } } }
})
