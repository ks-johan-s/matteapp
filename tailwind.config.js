/** Statisk Tailwind-build — ersätter cdn.tailwindcss.com (Play CDN).
    Generera om css/tailwind.css efter ändringar: npm run build:css */
export default {
    content: ['./index.html', './js/**/*.js'],
    theme: { extend: {} },
    plugins: []
};
