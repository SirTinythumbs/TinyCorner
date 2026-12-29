import {contactHandler} from './handler.js'

Deno.serve(contactHandler(Deno.env.get('RESEND_API_KEY')))
