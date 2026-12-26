export const projects = [
  {
    id: 'blog',
    name: 'Amelife',
    description: '把音游的选曲界面做成个人博客，在这里写日记、整理学习笔记，也记录自己做过的小项目。',
    stack: ['Astro', 'TypeScript', 'Markdown', 'Cloudflare Pages'],
    links: [
      { label: '浏览文章', href: '/posts/' },
      { label: '发布教程', href: '/posts/amelife-publishing-guide/' },
    ],
  },
  {
    id: 'video',
    name: 'AI 视频剪辑',
    description: '用 GPT 把《吹响吧！上低音号》的片段剪成了一支两分钟的 MAD，取名叫《迟来的二重奏》。',
    stack: ['GPT', 'MAD', '动画混剪'],
    video: {
      title: '迟来的二重奏',
      cover: 'https://i1.hdslb.com/bfs/archive/e8e4adc256ec367a9ff46e864908216d6582b5db.jpg@1200w_630h',
      duration: '02:00',
    },
    links: [
      { label: '去 B 站观看', href: 'https://www.bilibili.com/video/BV1FqUkzZEpw/' },
    ],
  },
];
