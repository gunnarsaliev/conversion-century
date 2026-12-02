import type { CollectionConfig } from 'payload'
import { adminOnlyCollection } from '../lib/roles'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { localizedSlugField } from '../utilities/localizedSlugField'
import { metaTextFields } from '../fields/sectionFields'

export const JobListings: CollectionConfig = {
  slug: 'job-listings',
  admin: {
    ...adminOnlyCollection.admin,
    useAsTitle: 'title',
    defaultColumns: ['title', 'type', 'location', 'updatedAt'],
  },
  access: {
    ...adminOnlyCollection.access,
    // Listings are shown on the public open-positions page.
    read: () => true,
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      localized: true,
    },
    localizedSlugField('title'),
    {
      name: 'type',
      type: 'select',
      required: true,
      defaultValue: 'full-time',
      options: [
        { label: 'Part-time', value: 'part-time' },
        { label: 'Full-time', value: 'full-time' },
        { label: 'Full-time/ Hybrid', value: 'full-time-hybrid' },
      ],
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'location',
      type: 'text',
      localized: true,
      admin: {
        position: 'sidebar',
      },
    },
    {
      // After this date the listing leaves the sitemap and its JobPosting
      // markup carries it as validThrough, as Google requires for expired
      // jobs. Left empty, the listing stays open.
      name: 'expiresAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayOnly',
        },
      },
    },
    {
      name: 'description',
      type: 'richText',
      editor: lexicalEditor(),
      localized: true,
    },
    {
      name: 'responsibilities',
      type: 'richText',
      editor: lexicalEditor(),
      localized: true,
    },
    {
      name: 'requirements',
      type: 'richText',
      editor: lexicalEditor(),
      localized: true,
    },
    {
      name: 'offer',
      type: 'richText',
      editor: lexicalEditor(),
      localized: true,
    },
    {
      // Left empty, the title and the start of the listing text are used.
      name: 'meta',
      label: 'SEO',
      type: 'group',
      fields: metaTextFields,
    },
  ],
}
