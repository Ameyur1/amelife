export const siteConfig = {
  siteName: 'Amelife',
  author: 'Ameyur1',
  description: '记录生活、学习、技术与持续发生的小事。',
  tagline: '隱約雷鳴，陰霾天空',
  siteUrl: 'https://amelife.pages.dev/', // 占位值：部署后改为真实网址
  avatar: '/images/avatars/ameyuri-avatar.jpg',
  backgrounds: {
    mobile: '/images/home/amelife-dawn-mobile.webp',
    dark: '/images/home/amelife-dawn.webp',
  },
  navigation: [
    { label: '首页', href: '/' }, { label: '文章', href: '/posts/' },
    { label: '分类', href: '/categories/' }, { label: '标签', href: '/tags/' },
    { label: '归档', href: '/archive/' }, { label: '项目', href: '/projects/' },
    { label: '关于', href: '/about/' },
  ],
  socialLinks: [
  { label: 'GitHub', href: 'https://github.com/Ameyur1' },
  { label: 'RSS', href: '/rss.xml' },
  { label: '邮箱', href: 'mailto:3478836721@qq.com' },
],
  footer: '愿每一次记录，都让生活更清晰一点。',
  theme: { accent: '#e79a54', defaultMode: 'system' as 'system' | 'light' | 'dark' },
};
