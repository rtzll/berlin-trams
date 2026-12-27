import { defineConfig } from 'vite'
import { prepareFleet } from './studio/build.ts'
import { socialPages } from './studio/social.ts'

export default defineConfig(async ({ isPreview }) => {
  if (!isPreview) await prepareFleet()
  return {
    plugins: [socialPages()],
    build: { rolldownOptions: { input: ['index.html', 'review.html'] } },
  }
})
