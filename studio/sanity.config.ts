import {defineConfig} from 'sanity'
import {structureTool} from 'sanity/structure'
import {visionTool} from '@sanity/vision'
import {frFRLocale} from '@sanity/locale-fr-fr'
import {schemaTypes, SINGLETONS, SITE_CREATED} from './schemaTypes'
import {structure} from './structure'

export default defineConfig({
  name: 'default',
  title: 'MICI Challenge',
  projectId: '1lwqjv2v',
  dataset: 'production',
  plugins: [structureTool({structure}), visionTool(), frFRLocale()],
  schema: {
    types: schemaTypes,
    // pages uniques et inscriptions : ni création ni duplication depuis le menu « + »
    templates: (templates) => templates.filter(({schemaType}) => ![...SINGLETONS, ...SITE_CREATED].includes(schemaType)),
  },
  document: {
    actions: (prev, {schemaType}) => {
      if (SINGLETONS.includes(schemaType)) return prev.filter(({action}) => action && ['publish', 'discardChanges', 'restore'].includes(action))
      if (SITE_CREATED.includes(schemaType)) return prev.filter(({action}) => action === 'delete')
      return prev
    },
  },
})
