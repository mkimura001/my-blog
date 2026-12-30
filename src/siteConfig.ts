export const siteConfig = {
  title: 'まさのひ',
  postsPerPage: 10,

  profile: {
    summary: '日々の記録や旅の写真などをゆるく残しています。',
    detailText: [
      '「まさのひ」にお越しいただきありがとうございます。',
      '旅先の風景や日々の出来事、一眼レフで撮った写真などを気の向くままに綴っています。',
    ],
  },

  links: {
    summary: '写真集や外部サイトへのリンクをまとめています。',
    items: [
      { label: '写真集', url: '#' },
      // 追加したい場合は下の行のコメントを外して書き換えてください
      // { label: 'Instagram', url: 'https://instagram.com/...' },
    ],
  },

  contact: {
    googleFormUrl: '', // GoogleフォームのURLができたらここに貼る
    email: '', // 公開用メールアドレスを載せる場合はここに記入（空欄なら非表示）
  },
};
