import {figure} from './objects/figure'
import {cta, inlineLink} from './primitives/link'
import {richText} from './primitives/rich-text'
import {formField} from './objects/form-field'
import {team} from './objects/team'
import {debate} from './objects/debate'
import {faqItem} from './objects/faq-item'
import {experienceItem} from './objects/experience-item'
import {settings} from './documents/settings'
import {home} from './documents/home'
import {edition} from './documents/edition'
import {speaker} from './documents/speaker'
import {galleryItem} from './documents/gallery-item'
import {subscription} from './documents/subscription'
import {formSettings} from './documents/form-settings'

export const SINGLETONS = ['home', 'settings', 'formSettings']
/** Créés par le site uniquement : pas de création ni de modification dans le Studio, suppression seule (droit à l'effacement) */
export const SITE_CREATED = ['subscription']
/** Identifiant du document unique de chaque singleton (privé si l'identifiant contient un point) */
export const SINGLETON_IDS: Record<string, string> = {home: 'home', settings: 'settings', formSettings: 'private.formSettings'}
export const schemaTypes = [figure, cta, inlineLink, richText, formField, team, debate, faqItem, experienceItem, settings, home, edition, speaker, galleryItem, subscription, formSettings]
