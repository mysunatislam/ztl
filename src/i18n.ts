import type { Lang } from './store.ts'
export const LANGS: Record<Lang, string> = { en: 'English', es: 'Español', bn: 'বাংলা' }
type T = Record<Lang, string>
export const UI = {
  queue: { en: 'Queue', es: 'Lista', bn: 'তালিকা' }, new: { en: 'New', es: 'Nueva', bn: 'নতুন' }, escalate: { en: 'Escalate', es: 'Escalar', bn: 'এসকেলেট' },
  appeals: { en: 'Appeals', es: 'Apelar', bn: 'আপিল' }, more: { en: 'More', es: 'Más', bn: 'আরও' }, reset: { en: 'Reset demo', es: 'Reiniciar demo', bn: 'ডেমো রিসেট' },
  role: { en: 'Role', es: 'Rol', bn: 'ভূমিকা' }, language: { en: 'Language', es: 'Idioma', bn: 'ভাষা' },
  letters: { en: 'Letters', es: 'Cartas', bn: 'চিঠি' }, clock: { en: 'Deadline clock', es: 'Plazos', bn: 'সময়সীমা' }, messages: { en: 'Messages', es: 'Mensajes', bn: 'বার্তা' },
  settings: { en: 'Settings', es: 'Ajustes', bn: 'সেটিংস' }, patient: { en: 'Patient status', es: 'Estado del paciente', bn: 'রোগীর অবস্থা' }, admin: { en: 'Admin', es: 'Administración', bn: 'অ্যাডমিন' },
  features: { en: 'Features', es: 'Funciones', bn: 'ফিচার' }, audit: { en: 'Audit and tests', es: 'Auditoría', bn: 'অডিট ও পরীক্ষা' },
  notice: { en: 'Synthetic demo data. Not affiliated with CMS, the AMA or any health plan. Not medical or legal advice.', es: 'Datos de demostración sintéticos. Sin relación con CMS, la AMA ni ningún plan de salud. No es consejo médico ni legal.', bn: 'কৃত্রিম ডেমো তথ্য। CMS, AMA বা কোনো স্বাস্থ্য পরিকল্পনার সঙ্গে সম্পর্কিত নয়। এটি চিকিৎসা বা আইনি পরামর্শ নয়।' },
} satisfies Record<string, T>
export const tr = (k: keyof typeof UI, l: Lang) => UI[k][l]

export const PATIENT = {
  title: { en: 'Where is my approval?', es: '¿Cómo va mi aprobación?', bn: 'আমার অনুমোদন কোথায়?' },
  lead: { en: 'Enter the code your clinic gave you.', es: 'Escriba el código que le dio su clínica.', bn: 'আপনার ক্লিনিক থেকে পাওয়া কোডটি লিখুন।' },
  code: { en: 'Your code', es: 'Su código', bn: 'আপনার কোড' }, show: { en: 'Show my status', es: 'Ver mi estado', bn: 'আমার অবস্থা দেখুন' },
  wrong: { en: 'We cannot find that code. Check it, or call the clinic.', es: 'No encontramos ese código. Revíselo o llame a la clínica.', bn: 'এই কোডটি পাওয়া যায়নি। কোডটি মিলিয়ে দেখুন অথবা ক্লিনিকে ফোন করুন।' },
  new: { en: 'Your clinic is preparing the request.', es: 'Su clínica está preparando la solicitud.', bn: 'আপনার ক্লিনিক অনুরোধটি তৈরি করছে।' },
  sent: { en: 'The request was sent. Your health plan is deciding.', es: 'La solicitud fue enviada. Su plan de salud está decidiendo.', bn: 'অনুরোধটি পাঠানো হয়েছে। আপনার স্বাস্থ্য পরিকল্পনা সিদ্ধান্ত নিচ্ছে।' },
  late: { en: 'The plan is late. Your clinic is asking for an answer.', es: 'El plan está atrasado. Su clínica está pidiendo una respuesta.', bn: 'স্বাস্থ্য পরিকল্পনা দেরি করছে। আপনার ক্লিনিক উত্তর চাইছে।' },
  denied: { en: 'The plan said no. Your clinic is reviewing an appeal. This is not final.', es: 'El plan dijo que no. Su clínica está revisando una apelación. No es definitivo.', bn: 'স্বাস্থ্য পরিকল্পনা "না" বলেছে। আপনার ক্লিনিক আপিল বিবেচনা করছে। এটি চূড়ান্ত নয়।' },
  approved: { en: 'Approved. The clinic will call you to schedule.', es: 'Aprobado. La clínica le llamará para dar la cita.', bn: 'অনুমোদিত। সময় ঠিক করতে ক্লিনিক আপনাকে ফোন করবে।' },
  due: { en: 'Answer expected by', es: 'Respuesta esperada antes del', bn: 'উত্তর পাওয়ার সম্ভাব্য শেষ তারিখ' },
  todo: { en: 'What you can do', es: 'Qué puede hacer', bn: 'আপনি যা করতে পারেন' },
  todoText: { en: 'Tell the clinic if your insurance changes. Keep your therapy visits.', es: 'Avise a la clínica si cambia su seguro. No falte a su terapia.', bn: 'আপনার বীমা বদলালে ক্লিনিককে জানান। থেরাপির ভিজিট চালিয়ে যান।' },
  emergency: { en: 'If you feel much worse, call 911 or go to an emergency room. Emergency care never waits for approval.', es: 'Si se siente mucho peor, llame al 911 o vaya a emergencias. La atención de emergencia nunca espera una aprobación.', bn: 'খুব বেশি খারাপ লাগলে ৯১১ নম্বরে ফোন করুন বা জরুরি বিভাগে যান। জরুরি চিকিৎসা কখনো অনুমোদনের জন্য অপেক্ষা করে না।' },
  sample: { en: 'Sample codes', es: 'Códigos de ejemplo', bn: 'নমুনা কোড' },
  service: { en: 'Request', es: 'Solicitud', bn: 'অনুরোধ' },
} satisfies Record<string, T>
/** Patient dates in the reader's language, from a plain local date. */
export const localDay = (d: string, l: Lang) => new Intl.DateTimeFormat({ en: 'en-US', es: 'es-US', bn: 'bn-BD' }[l], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T12:00:00Z'))
