/** A language Discord can show: its code, its own name and its English name. */
export interface Language {
    code: string
    name: string
    englishName: string
}

/** The languages the reference can show (metro module 01187, `enabled` ones), in its order. */
export const LANGUAGES: Language[] = [
    { code: 'en-US', name: 'English, US', englishName: 'English, US' },
    { code: 'en-GB', name: 'English, UK', englishName: 'English, UK' },
    { code: 'zh-CN', name: '中文', englishName: 'Chinese Simplified' },
    { code: 'zh-TW', name: '繁體中文', englishName: 'Traditional Chinese' },
    { code: 'cs', name: 'Čeština', englishName: 'Czech' },
    { code: 'da', name: 'Dansk', englishName: 'Danish' },
    { code: 'nl', name: 'Nederlands', englishName: 'Dutch' },
    { code: 'fr', name: 'Français', englishName: 'French' },
    { code: 'de', name: 'Deutsch', englishName: 'German' },
    { code: 'el', name: 'Ελληνικά', englishName: 'Greek' },
    { code: 'hu', name: 'Magyar', englishName: 'Hungarian' },
    { code: 'it', name: 'Italiano', englishName: 'Italian' },
    { code: 'ja', name: '日本語', englishName: 'Japanese' },
    { code: 'ko', name: '한국어', englishName: 'Korean' },
    { code: 'pl', name: 'Polski', englishName: 'Polish' },
    {
        code: 'pt-BR',
        name: 'Português do Brasil',
        englishName: 'Portuguese, Brazilian',
    },
    { code: 'ru', name: 'Русский', englishName: 'Russian' },
    { code: 'es-419', name: 'Español, LATAM', englishName: 'Spanish, LATAM' },
    { code: 'es-ES', name: 'Español', englishName: 'Spanish' },
    { code: 'sv-SE', name: 'Svenska', englishName: 'Swedish' },
    { code: 'tr', name: 'Türkçe', englishName: 'Turkish' },
    { code: 'bg', name: 'български', englishName: 'Bulgarian' },
    { code: 'uk', name: 'Українська', englishName: 'Ukrainian' },
    { code: 'fi', name: 'Suomi', englishName: 'Finnish' },
    { code: 'no', name: 'Norsk', englishName: 'Norwegian' },
    { code: 'hr', name: 'Hrvatski', englishName: 'Croatian' },
    { code: 'ro', name: 'Română', englishName: 'Romanian' },
    { code: 'lt', name: 'Lietuviškai', englishName: 'Lithuanian' },
    { code: 'th', name: 'ไทย', englishName: 'Thai' },
    { code: 'vi', name: 'Tiếng Việt', englishName: 'Vietnamese' },
    { code: 'hi', name: 'हिंदी', englishName: 'Hindi' },
]
