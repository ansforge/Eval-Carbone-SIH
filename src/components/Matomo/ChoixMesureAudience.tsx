'use client'

import { ReactElement } from 'react'

import { choisirLaMesureAudience, useMesureAudience } from './useMesureAudience'

export default function ChoixMesureAudience(): ReactElement {
  const isAutorisee = useMesureAudience()

  return (
    <div className="form-check mb-2">
      <input
        checked={isAutorisee}
        className="form-check-input"
        id="mesure-audience"
        onChange={(event) => {
          choisirLaMesureAudience(event.target.checked)
        }}
        type="checkbox"
      />
      <label className="form-check-label" htmlFor="mesure-audience">
        Autoriser les cookies de mesure d’audience
      </label>
    </div>
  )
}
