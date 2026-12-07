import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/** @type {import('next').NextConfig} */
const nextConfig = {
    allowedDevOrigins: ['172.24.192.1'],
    turbopack: {
        // Sets the absolute path to your frontend directory as the application root
        root: path.resolve(__dirname),
    },
};

export default nextConfig;
