import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
const proxy={'/api':{target:process.env.VITE_PROXY_TARGET||'http://127.0.0.1:8000',changeOrigin:false}};
export default defineConfig({base:'./',plugins:[react()],server:{host:'0.0.0.0',fs:{allow:['..']},proxy},preview:{proxy}});
