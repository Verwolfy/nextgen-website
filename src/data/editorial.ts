import type { Lang, Range } from './site';

// Editorial taxonomy, NOT approved products, performance claims or laboratory results.
type RangeTopics = Record<Range, readonly [string, string, string]>;
type EditorialCopy = {
  marketTag: string;
  homeStatus: string;
  homeContact: string;
  homeApproachTag: string;
  mascotAlt: string;
  rangesLead: string;
  topicsHeading: string;
  rangeDisclaimer: string;
  rangeBack: string;
  rangeCatalogue: string;
  rangeContact: string;
  rangeTopics: RangeTopics;
  aboutHeading: string;
  aboutKicker: string;
  aboutLead: string;
  aboutSteps: readonly [string, string, string];
  aboutDetails: readonly [string, string, string];
  aboutHighlights: readonly [readonly string[], readonly string[], readonly string[]];
  aboutCta: string;
  aboutNotice: string;
  resourceHeading: string;
  resourceLead: string;
  resourceTechTitle: string;
  resourceTechInfo: string;
  resourceSafetyTitle: string;
  resourceSafetyInfo: string;
  resourcePending: string;
};
export const editorialCopy: Record<Lang, EditorialCopy> = {
  fr: {
    marketTag: 'NextGen Building Solutions · Algérie',
    homeStatus: 'Découvrez les familles FENEK.',
    homeContact: 'Nous contacter',
    homeApproachTag: 'Notre démarche',
    mascotAlt: 'Nexo, mascotte NextGen',
    rangesLead: 'Parcourez les quatre familles FENEK et leurs domaines d’application.',
    topicsHeading: 'Domaines présentés',
    rangeDisclaimer: 'Pour les spécifications techniques et la disponibilité, contactez NextGen.',
    rangeBack: 'Toutes les gammes',
    rangeCatalogue: 'Explorer les références',
    rangeContact: 'Contacter NextGen',
    rangeTopics: {
      bond: ['Mortiers', 'Colles et joints', 'Réparation'],
      proof: ['Étanchéité', 'Protection', 'Résines'],
      flow: ['Béton', 'Mortier', 'Adjuvants'],
      paint: ['Peintures', 'Revêtements', 'Finitions'],
    },
    aboutHeading: 'Notre démarche industrielle',
    aboutKicker: 'Solutions BTPH · Vision industrielle',
    aboutLead: 'De l’analyse des besoins à la mise à disposition des produits : une démarche qui rapproche les solutions techniques des réalités du chantier.',
    aboutSteps: ['Concevoir pour le terrain', 'Produire avec méthode', 'Distribuer et accompagner'],
    aboutDetails: [
      'Étudier les contraintes des ouvrages et les usages des professionnels pour orienter les solutions de mortiers, résines, adjuvants et revêtements.',
      'Articuler matières premières, fabrication, conditionnement et suivi technique dans un processus organisé autour de la qualité et de la traçabilité.',
      'Rapprocher les solutions FENEK des distributeurs et des applicateurs, avec des informations utiles aux professionnels sur le terrain.',
    ],
    aboutHighlights: [
      ['Besoins des chantiers', 'Développement produit', 'Solutions adaptées'],
      ['Fabrication', 'Conditionnement', 'Contrôle qualité', 'Traçabilité'],
      ['Réseau professionnel', 'Assistance technique', 'Retour terrain'],
    ],
    aboutCta: 'Des solutions techniques. Une démarche industrielle. Un accompagnement de proximité.',
    aboutNotice: 'Les caractéristiques, contrôles et documents propres à chaque produit restent soumis aux validations requises.',
    resourceHeading: 'Ressources et documents',
    resourceLead: 'Retrouvez les fiches produits FENEK et les informations utiles à vos projets.',
    resourceTechTitle: 'Fiches produits FENEK',
    resourceTechInfo: 'Descriptifs, domaines d’application et présentations de nos 50 références.',
    resourceSafetyTitle: 'Fiches de données de sécurité',
    resourceSafetyInfo: 'Pour toute question relative aux fiches de sécurité, contactez notre équipe.',
    resourcePending: 'Nous contacter',
  },
  ar: {
    marketTag: 'NextGen Building Solutions · الجزائر',
    homeStatus: 'تعرّف على مجموعات FENEK.',
    homeContact: 'تواصل معنا',
    homeApproachTag: 'منهجية العمل',
    mascotAlt: 'نيكسو، شخصية نكست جن التوضيحية',
    rangesLead: 'تعرّف على مجموعات FENEK الأربع ومجالات استخدامها.',
    topicsHeading: 'مجالات الاستخدام',
    rangeDisclaimer: 'للحصول على التفاصيل الفنية والتوفر، تواصل مع فريق NextGen.',
    rangeBack: 'العودة إلى الفئات',
    rangeCatalogue: 'استعراض المراجع',
    rangeContact: 'تواصل مع نكست جن',
    rangeTopics: {
      bond: ['الملاط', 'لواصق البلاط وملء الفواصل', 'مواد الإصلاح'],
      proof: ['العزل المائي', 'الحماية السطحية', 'الراتنجات'],
      flow: ['الخرسانة', 'الملاط', 'الإضافات'],
      paint: ['الدهانات', 'الطلاءات', 'التشطيبات'],
    },
    aboutHeading: 'منهجيتنا الصناعية',
    aboutKicker: 'حلول البناء · رؤية صناعية',
    aboutLead: 'من دراسة الاحتياجات إلى توفير المنتجات: نهج يربط الحلول التقنية بمتطلبات مواقع البناء.',
    aboutSteps: ['تصميم حلول للميدان', 'تصنيع بمنهجية واضحة', 'التوزيع والمرافقة'],
    aboutDetails: [
      'دراسة متطلبات شركات المقاولات والمشاريع واستخدامات المهنيين لتوجيه حلول الملاط والراتنجات والإضافات والطلاءات.',
      'ربط المواد الأولية والتصنيع والتعبئة ومراجعة بيانات المنتجات والمتابعة التقنية ضمن منهج منظم يركز على الجودة وإمكانية التتبع.',
      'تقريب حلول FENEK من الموزعين والمطبقين عبر المعلومات الفنية المفيدة للمهنيين في الميدان.',
    ],
    aboutHighlights: [
      ['احتياجات المشاريع', 'تطوير المنتجات', 'حلول ملائمة'],
      ['التصنيع', 'التعبئة', 'مراقبة الجودة', 'التتبع'],
      ['شبكة المهنيين', 'الدعم التقني', 'ملاحظات الميدان'],
    ],
    aboutCta: 'حلول تقنية. منهجية صناعية. مرافقة قريبة من المهنيين.',
    aboutNotice: 'تظل خصائص كل منتج واختباراته ووثائقه خاضعة للمراجعة والموافقات اللازمة.',
    resourceHeading: 'الموارد والوثائق الفنية',
    resourceLead: 'تصفح بطاقات منتجات FENEK والمعلومات المفيدة لمشاريعك.',
    resourceTechTitle: 'بطاقات منتجات FENEK',
    resourceTechInfo: 'الأوصاف ومجالات الاستخدام وأشكال التعبئة المقترحة لمراجعنا الخمسين.',
    resourceSafetyTitle: 'نشرات بيانات السلامة',
    resourceSafetyInfo: 'للاستفسار عن نشرات السلامة، تواصل مع فريقنا.',
    resourcePending: 'تواصل معنا',
  },
  en: {
    marketTag: 'NextGen Building Solutions · Algeria',
    homeStatus: 'Discover the FENEK ranges.',
    homeContact: 'Contact us',
    homeApproachTag: 'Our approach',
    mascotAlt: 'Nexo, NextGen mascot',
    rangesLead: 'Explore the four FENEK families and their application areas.',
    topicsHeading: 'Areas covered',
    rangeDisclaimer: 'Contact NextGen for technical specifications and availability.',
    rangeBack: 'All product ranges',
    rangeCatalogue: 'Browse references',
    rangeContact: 'Contact NextGen',
    rangeTopics: {
      bond: ['Mortars', 'Adhesives and grouts', 'Repair'],
      proof: ['Waterproofing', 'Protection', 'Resins'],
      flow: ['Concrete', 'Mortar', 'Admixtures'],
      paint: ['Paints', 'Coatings', 'Finishes'],
    },
    aboutHeading: 'Our manufacturing approach',
    aboutKicker: 'Construction solutions · Industrial vision',
    aboutLead: 'From understanding project needs to making products available: a technical approach shaped around the realities of the jobsite.',
    aboutSteps: ['Design for the jobsite', 'Manufacture with purpose', 'Distribute and support'],
    aboutDetails: [
      'Study project requirements and professional uses to guide solutions across mortars, resins, admixtures and coatings.',
      'Connect raw materials, manufacturing, packaging and technical follow-up in a process focused on quality and traceability.',
      'Bring FENEK solutions closer to distributors and applicators with useful information for professionals on site.',
    ],
    aboutHighlights: [
      ['Site requirements', 'Product development', 'Fit-for-purpose solutions'],
      ['Manufacturing', 'Packaging', 'Quality checks', 'Traceability'],
      ['Professional network', 'Technical support', 'Field feedback'],
    ],
    aboutCta: 'Technical solutions. An industrial approach. Support close to the jobsite.',
    aboutNotice: 'Product-specific characteristics, checks and documents remain subject to the required approvals.',
    resourceHeading: 'Resources and documents',
    resourceLead: 'Explore FENEK product sheets and useful information for your projects.',
    resourceTechTitle: 'FENEK product sheets',
    resourceTechInfo: 'Descriptions, application areas and catalogue presentations for all 50 references.',
    resourceSafetyTitle: 'Safety data sheets',
    resourceSafetyInfo: 'For safety documentation, please contact our team.',
    resourcePending: 'Contact us',
  },
};
