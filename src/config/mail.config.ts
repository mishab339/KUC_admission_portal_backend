export default () => ({
  mail: {
    host: process.env.MAIL_HOST,
    port: parseInt(process.env.MAIL_PORT || '587'),
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASSWORD,
  },
});