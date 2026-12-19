import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// base './' lets the built site run from Back4App Web Hosting's public folder too.
export default defineConfig({ plugins: [react()], base: './' });
