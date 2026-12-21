/**
 * The back office's script, built by Vite (vite.config.ts) and loaded by AdminLayout: it
 * renders the page's client components (islands), every form among them.
 */
import Action from '@components/admin/Action'
import EventForm from '@components/admin/EventForm'
import MessageForm from '@components/admin/MessageForm'
import NoteForm from '@components/admin/NoteForm'
import PageNote from '@components/admin/PageNote'
import PersonForm from '@components/admin/PersonForm'
import SeatForm from '@components/admin/SeatForm'
import VoiceForm, { NewVoiceForm } from '@components/admin/VoiceForm'

import { mount } from './mount'

mount([PageNote, Action, EventForm, NoteForm, SeatForm, MessageForm, PersonForm, VoiceForm, NewVoiceForm])
