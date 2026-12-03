import {defineCliConfig} from 'sanity/cli'

export default defineCliConfig({
  api: {projectId: '1lwqjv2v', dataset: 'production'},
  // `npm run deploy` publie le Studio sur https://mici-challenge.sanity.studio
  studioHost: 'mici-challenge',
  deployment: {autoUpdates: true},
})
