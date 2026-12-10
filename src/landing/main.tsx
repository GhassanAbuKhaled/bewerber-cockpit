/**
 * Entry of the landing page: a page of its own (landingpage.html) with its own
 * small bundle, without the Cockpit, the router or the Supabase client.
 *
 *   landingpage.html?kampagne=<id>   the campaign record in this browser
 *   landingpage.html?beispiel        the example campaign, works anywhere
 *   …&quellen=1                      marks every text from the customer data
 */
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { LandingApp } from './landing-app'
import './landing.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <LandingApp />
      </MotionConfig>
    </LazyMotion>
  </StrictMode>,
)
