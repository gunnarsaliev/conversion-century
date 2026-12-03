import type { CollectionConfig } from 'payload'
import { adminOnlyCollection } from '../lib/roles'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { localizedSlugField } from '../utilities/localizedSlugField'
import { metaExtraFields } from '../fields/sectionFields'

export const CaseStudies: CollectionConfig = {
  slug: 'case-studies',
  admin: {
    ...adminOnlyCollection.admin,
    useAsTitle: 'title',
    defaultColumns: ['title', 'client', 'updatedAt'],
  },
  access: {
    ...adminOnlyCollection.access,
    // Case studies are shown on the public website.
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
      name: 'client',
      type: 'relationship',
      relationTo: 'clients',
      admin: {
        position: 'sidebar',
      },
    },
    {
      // The services behind these results. The case study links to them, and
      // each service page links back to its case studies.
      name: 'services',
      type: 'relationship',
      relationTo: 'services',
      hasMany: true,
      admin: {
        position: 'sidebar',
        description: 'Services behind these results. Linked from this case study and from each service page.',
      },
    },
    {
      // Shown to search engines as the article's datePublished. Left empty,
      // the creation date is used.
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
        date: {
          pickerAppearance: 'dayOnly',
        },
      },
    },
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
    },
    {
      name: 'overview',
      type: 'textarea',
      localized: true,
    },
    {
      name: 'achievements',
      type: 'array',
      fields: [
        {
          name: 'number',
          label: 'Number (%)',
          type: 'number',
          required: true,
        },
        {
          name: 'metric',
          type: 'text',
          required: true,
          localized: true,
          admin: {
            description: 'e.g. "Increase in organic traffic"',
          },
        },
      ],
    },
    {
      name: 'description',
      type: 'richText',
      editor: lexicalEditor(),
      localized: true,
    },
    {
      name: 'meta',
      type: 'group',
      fields: [
        {
          name: 'title',
          label: 'Meta title',
          type: 'text',
          localized: true,
        },
        {
          name: 'description',
          label: 'Meta description',
          type: 'textarea',
          localized: true,
        },
        ...metaExtraFields,
      ],
    },
  ],
}
