import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import { useChatStore } from './stores/chatStore'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)

// Rehydrate sessions from localStorage before mounting
const store = useChatStore()
store.loadSessions()

app.mount('#app')
