import { readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// each site's folder may keep a Total folder: a store of every photo, of
// which the site shows only some, so it stays out of the built site
const leaveOutPhotoStores = () => {
  let outDir
  return {
    name: 'leave-out-photo-stores',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    closeBundle() {
      const sites = join(outDir, 'sites')
      let folders = []
      try {
        folders = readdirSync(sites, { withFileTypes: true }).filter((f) => f.isDirectory())
      } catch {
        return
      }
      for (const folder of folders)
        rmSync(join(sites, folder.name, 'Total'), { recursive: true, force: true })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), leaveOutPhotoStores()],
})
