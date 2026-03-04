import React, { createContext, useContext, useState, useCallback, useMemo, useEffect } from 'react';

/* ═══════════════════════ Types ═══════════════════════ */
export type Language = 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

interface I18nContextValue {
  lang: Language;
  dir: Direction;
  setLang: (lang: Language) => void;
  t: (key: string, replacements?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = 'rabit-lang';

/* ═══════════════════════ Translations ═══════════════════════ */
const translations: Record<Language, Record<string, string>> = {
  en: {
    /* ── General ── */
    'app.name': 'Rabit',
    'app.tagline': 'Where conversations come alive',
    'app.loading': 'Loading…',
    'app.save': 'Save',
    'app.cancel': 'Cancel',
    'app.close': 'Close',
    'app.delete': 'Delete',
    'app.edit': 'Edit',
    'app.create': 'Create',
    'app.search': 'Search',
    'app.reset': 'Reset',
    'app.confirm': 'Confirm',
    'app.back': 'Back',
    'app.next': 'Next',
    'app.yes': 'Yes',
    'app.no': 'No',
    'app.or': 'or',
    'app.none': 'None',
    'app.copy': 'Copy',
    'app.copied': 'Copied!',
    'app.retry': 'Retry',
    'app.online': 'Online',
    'app.offline': 'Offline',
    'app.idle': 'Idle',

    /* ── Auth ── */
    'auth.login': 'Log In',
    'auth.signup': 'Sign Up',
    'auth.logout': 'Log Out',
    'auth.email': 'Email',
    'auth.password': 'Password',
    'auth.confirmPassword': 'Confirm Password',
    'auth.forgotPassword': 'Forgot password?',
    'auth.noAccount': "Don't have an account?",
    'auth.hasAccount': 'Already have an account?',
    'auth.displayName': 'Display Name',
    'auth.username': 'Username',

    /* ── Landing ── */
    'landing.getStarted': 'Get Started',
    'landing.hero.title': 'Where conversations come alive',
    'landing.hero.subtitle': 'Real-time messaging, servers, channels, voice calls, and more — all in one beautiful app.',
    'landing.features': 'Features',
    'landing.features.messaging': 'Real-time Messaging',
    'landing.features.messaging.desc': 'Instant messaging with typing indicators, read receipts, and markdown support.',
    'landing.features.servers': 'Servers & Groups',
    'landing.features.servers.desc': 'Create and manage servers with channels, categories, roles, and permissions.',
    'landing.features.channels': 'Channels & Categories',
    'landing.features.channels.desc': 'Organize conversations with public/private channels and custom categories.',
    'landing.features.threads': 'Threads & Replies',
    'landing.features.threads.desc': 'Keep discussions organized with threaded conversations and inline replies.',
    'landing.features.friends': 'Friends System',
    'landing.features.friends.desc': 'Send friend requests, manage your friend list, block users, and track online status.',
    'landing.features.roles': 'Roles & Permissions',
    'landing.features.roles.desc': 'Granular role-based access control with custom permissions and admin tools.',

    /* ── Settings ── */
    'settings.title': 'Settings',
    'settings.profile': 'My Profile',
    'settings.profile.desc': 'Avatar, banner, bio & username',
    'settings.appearance': 'Appearance',
    'settings.appearance.desc': 'Themes & display settings',
    'settings.account': 'Account',
    'settings.account.desc': 'Email, password & security',
    'settings.language': 'Language',
    'settings.language.desc': 'App language & region',
    'settings.debug': 'Debug Mode',
    'settings.debug.desc': 'Developer tools & diagnostics',
    'settings.debug.enable': 'Enable Debug Mode',
    'settings.debug.enable.desc': 'Shows debug panel with performance metrics, state inspector, and console logs.',
    'settings.debug.status.on': 'Debug mode is active',
    'settings.debug.status.off': 'Debug mode is disabled',

    /* ── Profile ── */
    'profile.displayName': 'Display Name',
    'profile.username': 'Username',
    'profile.phone': 'Phone',
    'profile.bio': 'Bio',
    'profile.banner': 'Profile Banner',
    'profile.uploadImage': 'Upload Image / GIF',
    'profile.removeImage': 'Remove Image',
    'profile.solidColors': 'Solid Colors',
    'profile.gradients': 'Gradients',
    'profile.unsavedChanges': 'You have unsaved changes',
    'profile.saveChanges': 'Save Changes',
    'profile.saved': 'Saved',
    'profile.placeholder.name': 'Your display name',
    'profile.placeholder.username': '@username',
    'profile.placeholder.phone': 'Your phone number',
    'profile.placeholder.bio': 'Tell people about yourself…',

    /* ── Appearance ── */
    'appearance.colorMode': 'Color Mode',
    'appearance.colorMode.desc': 'Choose between light, dark, or system theme',
    'appearance.theme': 'Theme',
    'appearance.theme.desc': 'Select a color theme for the interface',
    'appearance.light': 'Light',
    'appearance.dark': 'Dark',
    'appearance.system': 'System',

    /* ── Account ── */
    'account.info': 'Account Information',
    'account.email': 'Email',
    'account.username': 'Username',
    'account.userId': 'User ID',
    'account.unique': 'Unique',
    'account.dangerZone': 'Danger Zone',
    'account.dangerZone.desc': 'Once you delete your account, there is no going back. Please be certain.',
    'account.deleteAccount': 'Delete Account',

    /* ── Language ── */
    'language.title': 'Language',
    'language.current': 'Current Language',
    'language.select': 'Select Language',
    'language.english': 'English',
    'language.arabic': 'العربية',
    'language.direction': 'Text Direction',
    'language.ltr': 'Left to Right',
    'language.rtl': 'Right to Left',

    /* ── Sidebar ── */
    'sidebar.dms': 'Direct Messages',
    'sidebar.channels': 'Channels',
    'sidebar.friends': 'Friends',
    'sidebar.unreads': 'Unreads',
    'sidebar.mentions': 'Mentions',
    'sidebar.newMessage': 'New Message',
    'sidebar.searchPlaceholder': 'Search conversations…',
    'sidebar.createChannel': 'Create Channel',
    'sidebar.invite': 'Invite People',
    'sidebar.serverSettings': 'Server Settings',
    'sidebar.leaveServer': 'Leave Server',

    /* ── Chat ── */
    'chat.messagePlaceholder': 'Type a message…',
    'chat.editMessage': 'Edit Message',
    'chat.deleteMessage': 'Delete Message',
    'chat.reply': 'Reply',
    'chat.thread': 'Thread',
    'chat.pin': 'Pin Message',
    'chat.unpin': 'Unpin Message',
    'chat.reactions': 'Reactions',
    'chat.noMessages': 'No messages yet',
    'chat.startConversation': 'Start the conversation!',
    'chat.typing': 'is typing…',

    /* ── Server / Group ── */
    'server.create': 'Create Server',
    'server.join': 'Join Server',
    'server.leave': 'Leave Server',
    'server.settings': 'Server Settings',
    'server.members': 'Members',
    'server.roles': 'Roles',
    'server.inviteCode': 'Invite Code',

    /* ── Friends ── */
    'friends.all': 'All Friends',
    'friends.online': 'Online',
    'friends.pending': 'Pending',
    'friends.blocked': 'Blocked',
    'friends.add': 'Add Friend',
    'friends.remove': 'Remove Friend',
    'friends.block': 'Block',
    'friends.unblock': 'Unblock',
    'friends.accept': 'Accept',
    'friends.decline': 'Decline',

    /* ── Notifications ── */
    'notifications.title': 'Notifications',
    'notifications.empty': 'No notifications',
    'notifications.markAllRead': 'Mark all as read',

    /* ── Docs ── */
    'docs.title': 'Documentation',
    'docs.subtitle': 'Everything you need to know about Rabit',
    'docs.gettingStarted': 'Getting Started',
    'docs.gettingStarted.desc': 'Learn how to set up and start using Rabit',
    'docs.setup': 'Setup & Installation',
    'docs.setup.step1': '1. Clone the repository',
    'docs.setup.step1.desc': 'Clone the Rabit repository from GitHub to your local machine.',
    'docs.setup.step2': '2. Install dependencies',
    'docs.setup.step2.desc': 'Install all required packages for both the client and server.',
    'docs.setup.step3': '3. Configure environment',
    'docs.setup.step3.desc': 'Create a .env file in the root directory and configure your settings.',
    'docs.setup.step4': '4. Start the server',
    'docs.setup.step4.desc': 'Start the NestJS backend server.',
    'docs.setup.step5': '5. Start the client',
    'docs.setup.step5.desc': 'Start the Vite development server for the frontend.',
    'docs.features': 'Features',
    'docs.features.desc': 'Explore all the features Rabit has to offer',

    'docs.feature.messaging.title': 'Real-time Messaging',
    'docs.feature.messaging.desc': 'Send and receive messages instantly with WebSocket-powered real-time communication. Supports markdown formatting, code blocks, emoji reactions, file attachments, and image sharing.',

    'docs.feature.servers.title': 'Servers & Groups',
    'docs.feature.servers.desc': 'Create your own servers (groups) with custom names and icons. Manage members, set up roles with granular permissions, and organize your community.',

    'docs.feature.channels.title': 'Channels & Categories',
    'docs.feature.channels.desc': 'Organize your server with text channels grouped into categories. Support for public and private channels with custom permissions per channel.',

    'docs.feature.threads.title': 'Threads & Replies',
    'docs.feature.threads.desc': 'Keep conversations organized with threaded discussions. Reply to specific messages inline or open a full thread panel for focused discussions.',

    'docs.feature.dms.title': 'Direct Messages',
    'docs.feature.dms.desc': 'Send private messages to other users. Real-time typing indicators, read receipts, and message history.',

    'docs.feature.friends.title': 'Friends System',
    'docs.feature.friends.desc': 'Send and receive friend requests, manage your friends list, block/unblock users, and see online status of your friends.',

    'docs.feature.roles.title': 'Roles & Permissions',
    'docs.feature.roles.desc': 'Create custom roles with granular permissions. Control who can manage channels, kick members, send messages, and more.',

    'docs.feature.voice.title': 'Voice Calls',
    'docs.feature.voice.desc': 'Join voice channels for real-time audio communication powered by Stream. Supports mute, deafen, and speaker controls.',

    'docs.feature.themes.title': 'Themes & Customization',
    'docs.feature.themes.desc': 'Choose from multiple theme presets or switch between light, dark, and system modes. Personalize your profile with custom banners and avatars.',

    'docs.feature.notifications.title': 'Notifications',
    'docs.feature.notifications.desc': 'Stay up to date with real-time notifications for messages, friend requests, mentions, and server events.',

    'docs.feature.search.title': 'Search',
    'docs.feature.search.desc': 'Search through messages, channels, and users to quickly find what you need.',

    'docs.feature.markdown.title': 'Markdown Support',
    'docs.feature.markdown.desc': 'Format your messages with full markdown support including bold, italic, code blocks, links, lists, and more.',

    'docs.feature.emoji.title': 'Emoji & Reactions',
    'docs.feature.emoji.desc': 'Express yourself with a full emoji picker and react to messages with any emoji.',

    'docs.feature.files.title': 'File Sharing',
    'docs.feature.files.desc': 'Share files and images with drag-and-drop support. Preview images inline and download files easily.',

    'docs.feature.i18n.title': 'Multi-language Support',
    'docs.feature.i18n.desc': 'Rabit supports English and Arabic (Khaliji) with full RTL layout support. Switch languages instantly from settings.',

    'docs.techStack': 'Technology Stack',
    'docs.techStack.desc': 'Built with modern technologies',
    'docs.techStack.frontend': 'Frontend',
    'docs.techStack.backend': 'Backend',
    'docs.techStack.frontend.items': 'React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, Radix UI',
    'docs.techStack.backend.items': 'NestJS, TypeScript, Socket.IO, Stream Video SDK',

    'docs.shortcuts': 'Keyboard Shortcuts',
    'docs.shortcuts.desc': 'Boost your productivity with keyboard shortcuts',
    'docs.shortcut.escape': 'Close dialogs / panels',
    'docs.shortcut.search': 'Focus search',

    'docs.faq': 'FAQ',
    'docs.faq.q1': 'How do I create a server?',
    'docs.faq.a1': 'Click the "+" button in the left server strip to create a new server. Give it a name and optionally upload an icon.',
    'docs.faq.q2': 'How do I invite people?',
    'docs.faq.a2': 'Right-click on a server and select "Invite Code" to generate a shareable invite link.',
    'docs.faq.q3': 'Can I customize my profile?',
    'docs.faq.a3': 'Yes! Go to Settings > My Profile to change your avatar, banner, bio, and username.',
    'docs.faq.q4': 'How do I enable debug mode?',
    'docs.faq.a4': 'Set VITE_DEBUG_MODE=true in your .env file, or toggle it in Settings > Debug Mode.',
    'docs.faq.q5': 'How do I switch languages?',
    'docs.faq.a5': 'Go to Settings > Language and select your preferred language. The app will switch instantly.',
  },

  ar: {
    /* ── General ── */
    'app.name': 'رابت',
    'app.tagline': 'وين المحادثات تنبض بالحياة',
    'app.loading': 'جاري التحميل…',
    'app.save': 'حفظ',
    'app.cancel': 'إلغاء',
    'app.close': 'إغلاق',
    'app.delete': 'حذف',
    'app.edit': 'تعديل',
    'app.create': 'إنشاء',
    'app.search': 'بحث',
    'app.reset': 'إعادة تعيين',
    'app.confirm': 'تأكيد',
    'app.back': 'رجوع',
    'app.next': 'التالي',
    'app.yes': 'نعم',
    'app.no': 'لا',
    'app.or': 'أو',
    'app.none': 'لا يوجد',
    'app.copy': 'نسخ',
    'app.copied': 'تم النسخ!',
    'app.retry': 'إعادة المحاولة',
    'app.online': 'متصل',
    'app.offline': 'غير متصل',
    'app.idle': 'خامل',

    /* ── Auth ── */
    'auth.login': 'تسجيل الدخول',
    'auth.signup': 'إنشاء حساب',
    'auth.logout': 'تسجيل الخروج',
    'auth.email': 'البريد الإلكتروني',
    'auth.password': 'كلمة المرور',
    'auth.confirmPassword': 'تأكيد كلمة المرور',
    'auth.forgotPassword': 'نسيت كلمة المرور؟',
    'auth.noAccount': 'ما عندك حساب؟',
    'auth.hasAccount': 'عندك حساب؟',
    'auth.displayName': 'الاسم المعروض',
    'auth.username': 'اسم المستخدم',

    /* ── Landing ── */
    'landing.getStarted': 'ابدأ الحين',
    'landing.hero.title': 'وين المحادثات تنبض بالحياة',
    'landing.hero.subtitle': 'محادثات فورية، سيرفرات، قنوات، مكالمات صوتية، وأكثر — كلها في تطبيق واحد.',
    'landing.features': 'المميزات',
    'landing.features.messaging': 'محادثات فورية',
    'landing.features.messaging.desc': 'رسائل فورية مع مؤشرات الكتابة وتأكيدات القراءة ودعم ماركداون.',
    'landing.features.servers': 'سيرفرات ومجموعات',
    'landing.features.servers.desc': 'أنشئ وأدر سيرفرات بقنوات وتصنيفات وأدوار وصلاحيات.',
    'landing.features.channels': 'قنوات وتصنيفات',
    'landing.features.channels.desc': 'نظّم محادثاتك بقنوات عامة وخاصة مع تصنيفات مخصصة.',
    'landing.features.threads': 'المواضيع والردود',
    'landing.features.threads.desc': 'خلّ النقاشات منظمة بمحادثات مترابطة وردود مباشرة.',
    'landing.features.friends': 'نظام الأصدقاء',
    'landing.features.friends.desc': 'أرسل طلبات صداقة، أدر قائمة أصدقائك، حظر المستخدمين، وتتبع حالة الاتصال.',
    'landing.features.roles': 'الأدوار والصلاحيات',
    'landing.features.roles.desc': 'تحكم دقيق بالأدوار مع صلاحيات مخصصة وأدوات إدارة.',

    /* ── Settings ── */
    'settings.title': 'الإعدادات',
    'settings.profile': 'ملفي الشخصي',
    'settings.profile.desc': 'الصورة، البانر، النبذة واسم المستخدم',
    'settings.appearance': 'المظهر',
    'settings.appearance.desc': 'الثيمات وإعدادات العرض',
    'settings.account': 'الحساب',
    'settings.account.desc': 'البريد الإلكتروني، كلمة المرور والأمان',
    'settings.language': 'اللغة',
    'settings.language.desc': 'لغة التطبيق والمنطقة',
    'settings.debug': 'وضع التطوير',
    'settings.debug.desc': 'أدوات المطور والتشخيص',
    'settings.debug.enable': 'تفعيل وضع التطوير',
    'settings.debug.enable.desc': 'يعرض لوحة التطوير مع مقاييس الأداء ومتفحص الحالة وسجل الكونسول.',
    'settings.debug.status.on': 'وضع التطوير مفعّل',
    'settings.debug.status.off': 'وضع التطوير متوقف',

    /* ── Profile ── */
    'profile.displayName': 'الاسم المعروض',
    'profile.username': 'اسم المستخدم',
    'profile.phone': 'الهاتف',
    'profile.bio': 'النبذة',
    'profile.banner': 'بانر الملف الشخصي',
    'profile.uploadImage': 'رفع صورة / GIF',
    'profile.removeImage': 'إزالة الصورة',
    'profile.solidColors': 'ألوان ثابتة',
    'profile.gradients': 'تدرجات',
    'profile.unsavedChanges': 'عندك تغييرات ما انحفظت',
    'profile.saveChanges': 'حفظ التغييرات',
    'profile.saved': 'تم الحفظ',
    'profile.placeholder.name': 'اسمك المعروض',
    'profile.placeholder.username': '@اسم_المستخدم',
    'profile.placeholder.phone': 'رقم هاتفك',
    'profile.placeholder.bio': 'قول للناس عن نفسك…',

    /* ── Appearance ── */
    'appearance.colorMode': 'وضع الألوان',
    'appearance.colorMode.desc': 'اختر بين الوضع الفاتح أو الغامق أو وضع النظام',
    'appearance.theme': 'الثيم',
    'appearance.theme.desc': 'اختر ثيم ألوان للواجهة',
    'appearance.light': 'فاتح',
    'appearance.dark': 'غامق',
    'appearance.system': 'النظام',

    /* ── Account ── */
    'account.info': 'معلومات الحساب',
    'account.email': 'البريد الإلكتروني',
    'account.username': 'اسم المستخدم',
    'account.userId': 'معرف المستخدم',
    'account.unique': 'فريد',
    'account.dangerZone': 'منطقة الخطر',
    'account.dangerZone.desc': 'إذا حذفت حسابك ما فيه رجعة. تأكد من قرارك.',
    'account.deleteAccount': 'حذف الحساب',

    /* ── Language ── */
    'language.title': 'اللغة',
    'language.current': 'اللغة الحالية',
    'language.select': 'اختر اللغة',
    'language.english': 'English',
    'language.arabic': 'العربية (خليجي)',
    'language.direction': 'اتجاه النص',
    'language.ltr': 'من اليسار لليمين',
    'language.rtl': 'من اليمين لليسار',

    /* ── Sidebar ── */
    'sidebar.dms': 'الرسائل المباشرة',
    'sidebar.channels': 'القنوات',
    'sidebar.friends': 'الأصدقاء',
    'sidebar.unreads': 'غير المقروءة',
    'sidebar.mentions': 'الإشارات',
    'sidebar.newMessage': 'رسالة جديدة',
    'sidebar.searchPlaceholder': 'ابحث في المحادثات…',
    'sidebar.createChannel': 'إنشاء قناة',
    'sidebar.invite': 'دعوة أشخاص',
    'sidebar.serverSettings': 'إعدادات السيرفر',
    'sidebar.leaveServer': 'مغادرة السيرفر',

    /* ── Chat ── */
    'chat.messagePlaceholder': 'اكتب رسالة…',
    'chat.editMessage': 'تعديل الرسالة',
    'chat.deleteMessage': 'حذف الرسالة',
    'chat.reply': 'رد',
    'chat.thread': 'موضوع',
    'chat.pin': 'تثبيت الرسالة',
    'chat.unpin': 'إلغاء تثبيت الرسالة',
    'chat.reactions': 'ردود الفعل',
    'chat.noMessages': 'ما فيه رسائل بعد',
    'chat.startConversation': 'ابدأ المحادثة!',
    'chat.typing': 'يكتب…',

    /* ── Server / Group ── */
    'server.create': 'إنشاء سيرفر',
    'server.join': 'الانضمام لسيرفر',
    'server.leave': 'مغادرة السيرفر',
    'server.settings': 'إعدادات السيرفر',
    'server.members': 'الأعضاء',
    'server.roles': 'الأدوار',
    'server.inviteCode': 'كود الدعوة',

    /* ── Friends ── */
    'friends.all': 'كل الأصدقاء',
    'friends.online': 'متصلين',
    'friends.pending': 'معلّقة',
    'friends.blocked': 'محظورين',
    'friends.add': 'إضافة صديق',
    'friends.remove': 'إزالة صديق',
    'friends.block': 'حظر',
    'friends.unblock': 'إلغاء الحظر',
    'friends.accept': 'قبول',
    'friends.decline': 'رفض',

    /* ── Notifications ── */
    'notifications.title': 'الإشعارات',
    'notifications.empty': 'ما فيه إشعارات',
    'notifications.markAllRead': 'تعيين الكل كمقروء',

    /* ── Docs ── */
    'docs.title': 'التوثيق',
    'docs.subtitle': 'كل شي تحتاج تعرفه عن رابت',
    'docs.gettingStarted': 'البداية',
    'docs.gettingStarted.desc': 'تعلّم كيف تثبت وتبدأ تستخدم رابت',
    'docs.setup': 'التثبيت والإعداد',
    'docs.setup.step1': '١. استنسخ المستودع',
    'docs.setup.step1.desc': 'استنسخ مستودع رابت من GitHub على جهازك.',
    'docs.setup.step2': '٢. ثبّت المتطلبات',
    'docs.setup.step2.desc': 'ثبّت كل الحزم المطلوبة للعميل والسيرفر.',
    'docs.setup.step3': '٣. تهيئة البيئة',
    'docs.setup.step3.desc': 'أنشئ ملف .env في المجلد الرئيسي وعدّل إعداداتك.',
    'docs.setup.step4': '٤. شغّل السيرفر',
    'docs.setup.step4.desc': 'شغّل سيرفر NestJS الخلفي.',
    'docs.setup.step5': '٥. شغّل العميل',
    'docs.setup.step5.desc': 'شغّل سيرفر Vite للتطوير للواجهة الأمامية.',
    'docs.features': 'المميزات',
    'docs.features.desc': 'استكشف كل مميزات رابت',

    'docs.feature.messaging.title': 'محادثات فورية',
    'docs.feature.messaging.desc': 'أرسل واستقبل رسائل فوراً مع تواصل فوري بالويب سوكت. يدعم تنسيق ماركداون، بلوكات الكود، ردود فعل بالإيموجي، مرفقات ملفات، ومشاركة الصور.',

    'docs.feature.servers.title': 'سيرفرات ومجموعات',
    'docs.feature.servers.desc': 'أنشئ سيرفراتك الخاصة مع أسماء وأيقونات مخصصة. أدر الأعضاء، عيّن أدوار بصلاحيات دقيقة، ونظّم مجتمعك.',

    'docs.feature.channels.title': 'قنوات وتصنيفات',
    'docs.feature.channels.desc': 'نظّم سيرفرك بقنوات نصية مجمّعة في تصنيفات. دعم للقنوات العامة والخاصة مع صلاحيات مخصصة لكل قناة.',

    'docs.feature.threads.title': 'المواضيع والردود',
    'docs.feature.threads.desc': 'خلّ المحادثات منظمة بنقاشات مترابطة. رد على رسائل محددة مباشرة أو افتح لوحة موضوع كاملة للنقاشات المركزة.',

    'docs.feature.dms.title': 'الرسائل المباشرة',
    'docs.feature.dms.desc': 'أرسل رسائل خاصة لمستخدمين ثانيين. مؤشرات كتابة فورية، تأكيدات قراءة، وسجل رسائل.',

    'docs.feature.friends.title': 'نظام الأصدقاء',
    'docs.feature.friends.desc': 'أرسل واستقبل طلبات صداقة، أدر قائمة أصدقائك، احظر/ألغِ حظر المستخدمين، وشف حالة اتصال أصدقائك.',

    'docs.feature.roles.title': 'الأدوار والصلاحيات',
    'docs.feature.roles.desc': 'أنشئ أدوار مخصصة بصلاحيات دقيقة. تحكم بمن يقدر يدير القنوات، يطرد أعضاء، يرسل رسائل، وأكثر.',

    'docs.feature.voice.title': 'مكالمات صوتية',
    'docs.feature.voice.desc': 'ادخل قنوات صوتية للتواصل الصوتي الفوري بتقنية Stream. يدعم كتم الصوت وكتم السماعة وتحكم المتحدث.',

    'docs.feature.themes.title': 'ثيمات وتخصيص',
    'docs.feature.themes.desc': 'اختر من ثيمات متعددة أو بدّل بين الوضع الفاتح والغامق ووضع النظام. خصص ملفك الشخصي ببانرات وصور مخصصة.',

    'docs.feature.notifications.title': 'الإشعارات',
    'docs.feature.notifications.desc': 'خلّك محدّث بإشعارات فورية للرسائل وطلبات الصداقة والإشارات وأحداث السيرفر.',

    'docs.feature.search.title': 'البحث',
    'docs.feature.search.desc': 'ابحث في الرسائل والقنوات والمستخدمين لتلاقي اللي تحتاجه بسرعة.',

    'docs.feature.markdown.title': 'دعم ماركداون',
    'docs.feature.markdown.desc': 'نسّق رسائلك بدعم ماركداون كامل يشمل الخط العريض والمائل وبلوكات الكود والروابط والقوائم وأكثر.',

    'docs.feature.emoji.title': 'إيموجي وردود فعل',
    'docs.feature.emoji.desc': 'عبّر عن نفسك بمنتقي إيموجي كامل ورد على الرسائل بأي إيموجي.',

    'docs.feature.files.title': 'مشاركة الملفات',
    'docs.feature.files.desc': 'شارك ملفات وصور بالسحب والإفلات. استعرض الصور مباشرة وحمّل الملفات بسهولة.',

    'docs.feature.i18n.title': 'دعم متعدد اللغات',
    'docs.feature.i18n.desc': 'رابت يدعم الإنجليزية والعربية (الخليجية) مع دعم كامل لتخطيط RTL. بدّل اللغات فوراً من الإعدادات.',

    'docs.techStack': 'التقنيات المستخدمة',
    'docs.techStack.desc': 'مبني بأحدث التقنيات',
    'docs.techStack.frontend': 'الواجهة الأمامية',
    'docs.techStack.backend': 'الواجهة الخلفية',
    'docs.techStack.frontend.items': 'React 19, TypeScript, Vite, Tailwind CSS 4, Framer Motion, Radix UI',
    'docs.techStack.backend.items': 'NestJS, TypeScript, Socket.IO, Stream Video SDK',

    'docs.shortcuts': 'اختصارات لوحة المفاتيح',
    'docs.shortcuts.desc': 'زد إنتاجيتك باختصارات لوحة المفاتيح',
    'docs.shortcut.escape': 'إغلاق النوافذ / اللوحات',
    'docs.shortcut.search': 'التركيز على البحث',

    'docs.faq': 'الأسئلة الشائعة',
    'docs.faq.q1': 'كيف أنشئ سيرفر؟',
    'docs.faq.a1': 'اضغط على زر "+" في شريط السيرفرات اليسار عشان تنشئ سيرفر جديد. سمّه واختيارياً ارفع أيقونة.',
    'docs.faq.q2': 'كيف أدعو أشخاص؟',
    'docs.faq.a2': 'اضغط يمين على سيرفر واختر "كود الدعوة" عشان تنشئ رابط دعوة تقدر تشاركه.',
    'docs.faq.q3': 'أقدر أخصص ملفي الشخصي؟',
    'docs.faq.a3': 'أكيد! روح للإعدادات > ملفي الشخصي عشان تغيّر صورتك والبانر والنبذة واسم المستخدم.',
    'docs.faq.q4': 'كيف أفعّل وضع التطوير؟',
    'docs.faq.a4': 'حط VITE_DEBUG_MODE=true في ملف .env، أو فعّله من الإعدادات > وضع التطوير.',
    'docs.faq.q5': 'كيف أبدّل اللغة؟',
    'docs.faq.a5': 'روح للإعدادات > اللغة واختر لغتك المفضلة. التطبيق يتبدل فوراً.',
  },
};

/* ═══════════════════════ Provider ═══════════════════════ */
export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      return (localStorage.getItem(STORAGE_KEY) as Language) || 'en';
    } catch {
      return 'en';
    }
  });

  const dir: Direction = lang === 'ar' ? 'rtl' : 'ltr';

  const setLang = useCallback((newLang: Language) => {
    setLangState(newLang);
    try {
      localStorage.setItem(STORAGE_KEY, newLang);
    } catch {}
  }, []);

  /* Apply dir attribute to html element */
  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = lang;

    /* Add/remove RTL font class */
    if (lang === 'ar') {
      document.documentElement.style.fontFamily = "'Segoe UI', 'Tahoma', 'Arial', 'Noto Sans Arabic', sans-serif";
    } else {
      document.documentElement.style.fontFamily = '';
    }
  }, [lang, dir]);

  const t = useCallback(
    (key: string, replacements?: Record<string, string | number>): string => {
      let text = translations[lang]?.[key] ?? translations.en?.[key] ?? key;
      if (replacements) {
        Object.entries(replacements).forEach(([k, v]) => {
          text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
        });
      }
      return text;
    },
    [lang],
  );

  const value = useMemo(() => ({ lang, dir, setLang, t }), [lang, dir, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export const useI18n = (): I18nContextValue => {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
};

export default I18nContext;
