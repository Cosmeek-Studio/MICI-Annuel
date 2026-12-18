import {figure} from './objects/figure'
import {cta, linkMark} from './primitives/link'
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
import {registration} from './documents/registration'

export const SINGLETONS = ['home', 'settings', 'formSettings']
/** Créés par le site uniquement : pas de création ni de modification dans le Studio, suppression seule (droit à l'effacement) */
export const SITE_CREATED = ['subscription', 'registration']
/** Identifiant du document unique de chaque singleton (privé si l'identifiant contient un point) */
export const SINGLETON_IDS: Record<string, string> = {home: 'home', settings: 'settings', formSettings: 'private.formSettings'}
export const schemaTypes = [figure, cta, linkMark, team, debate, faqItem, experienceItem, settings, home, edition, speaker, galleryItem, subscription, registration, formSettings]
