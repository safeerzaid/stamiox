/**
 * Alignment corrections for templates, measured in Chrome with the real fonts (letter ink
 * shapes, rotated on curves): curved text centred in its band with clearance from both rings,
 * no touching letters, nothing touching a frame or a side star. Applied after the layout pass.
 * Keyed by template id, then element id.
 */
export const TEMPLATE_FIXES: Record<string, Record<string, Record<string, number>>> = {
  'template-corporate-executive-gold': {
    'top-arc-text': {
      letterSpacing: 0.36
    },
    'bottom-arc-text': {
      letterSpacing: 0.48
    }
  },
  'template-notary-public-official': {
    'notary-top-arc': {
      fontSize: 2.146,
      letterSpacing: 0.6
    },
    'notary-bottom-arc': {
      fontSize: 2.19,
      letterSpacing: 0.72
    }
  },
  'template-wedding-floral-monogram': {
    'wed-names': {
      letterSpacing: 0.48
    },
    'wed-date': {
      letterSpacing: 0.12
    }
  },
  'template-advocate-solicitor-legal-seal': {
    'arc-top': {
      letterSpacing: 0.64
    },
    'arc-bottom': {
      letterSpacing: 0.44
    }
  },
  'template-iso-9001-certified-seal': {
    'arc-top': {
      letterSpacing: 0.32
    },
    'arc-bottom': {
      letterSpacing: 0.44
    }
  },
  'template-university-academic-registrar-seal': {
    'arc-top': {
      letterSpacing: 0.34
    }
  },
  'template-ex-libris-library-book-stamp': {
    'arc-top': {
      letterSpacing: 0.34
    },
    'arc-bottom': {
      letterSpacing: 0.52
    }
  },
  'template-certified-organic-product-seal': {
    'arc-top': {
      letterSpacing: 0.44
    },
    'arc-bottom': {
      letterSpacing: 0.42
    }
  },
  'template-artisanal-coffee-roasters-seal': {
    'arc-top': {
      letterSpacing: 0.46
    },
    'arc-bottom': {
      letterSpacing: 0.32
    }
  },
  'template-chartered-accountant-ca-seal': {
    'arc-top': {
      letterSpacing: 0.42
    }
  },
  'template-craft-bakery-patisserie-seal': {
    'arc-top': {
      letterSpacing: 0.42
    },
    'arc-bottom': {
      letterSpacing: 0.52
    }
  },
  'template-notary-public-state-crest-seal': {
    'arc-top': {
      letterSpacing: 0.34
    }
  },
  'template-botanical-floral-apothecary-seal': {
    'arc-top': {
      letterSpacing: 0.34
    },
    'arc-bottom': {
      letterSpacing: 0.42
    }
  },
  'template-nautical-maritime-heritage-seal': {
    'arc-bottom': {
      letterSpacing: 0.34
    }
  },
  'template-diamond-crown-luxury-jewelry-seal': {
    'arc-top': {
      letterSpacing: 0.34
    }
  },
  'template-blossom-scallop-boutique-patisserie-seal': {
    'arc-top': {
      letterSpacing: 0.34
    },
    'arc-bottom': {
      letterSpacing: 0.42
    }
  },
  'template-royal-heritage-crest-monogram': {
    'arc-top': {
      letterSpacing: 0.46
    }
  },
  'template-official-court-certification-attestation-seal': {
    'arc-top': {
      letterSpacing: 0.44
    },
    'arc-bottom': {
      letterSpacing: 0.44
    }
  },
  'template-government-authorized-officer-seal': {
    'arc-top': {
      fontSize: 2.124,
      letterSpacing: 0.46
    },
    'arc-bottom': {
      letterSpacing: 0.42
    }
  },
  'template-civil-architectural-engineer-seal': {
    'arc-top': {
      letterSpacing: 0.34
    }
  },
  'template-family-crest-initial-monogram-seal': {
    'arc-top': {
      letterSpacing: 0.32
    }
  },
  'template-pro-company-common-seal': {
    'arc-bottom': {
      letterSpacing: 0.47
    }
  },
  'template-pro-director-authorised-seal': {
    'arc-top': {
      fontSize: 2.124,
      letterSpacing: 0.73
    }
  },
  'template-pro-notary-scalloped': {
    'arc-top': {
      letterSpacing: 0.47
    },
    'arc-bottom': {
      letterSpacing: 0.49
    }
  },
  'template-pro-doctor-caduceus-seal': {
    'arc-top': {
      letterSpacing: 0.47
    }
  },
  'template-pro-professional-engineer': {
    'arc-top': {
      letterSpacing: 0.47
    },
    'arc-bottom': {
      letterSpacing: 0.47
    }
  },
  'template-pro-verified-shield': {
    'arc-top': {
      letterSpacing: 0.47
    }
  },
  'template-pro-cafe-rope': {
    'arc-top': {
      radius: 14.521
    }
  },
  'template-pro-school-principal-seal': {
    'arc-top': {
      fontSize: 2.036,
      letterSpacing: 0.41
    }
  },
  'template-pro-association-secretary-seal': {
    'arc-top': {
      letterSpacing: 0.37
    }
  },
  'template-pro-village-office-seal': {
    'arc-top': {
      letterSpacing: 0.37
    }
  },
  'template-pro-notary-india': {
    'arc-top': {
      letterSpacing: 0.47
    },
    'arc-bottom': {
      letterSpacing: 0.47
    }
  },
  'template-pro-architect-seal': {
    'arc-bottom': {
      radius: 18.024
    }
  },
  'template-pro-pharmacy-seal': {
    'arc-bottom': {
      radius: 16.064
    }
  },
  'template-pro-family-monogram-checkered': {
    'arc-top': {
      letterSpacing: 0.62
    }
  },
  'template-pro-ayurveda-clinic': {
    'arc-top': {
      letterSpacing: 0.61
    }
  },
  'template-pro-script-wedding': {
    'arc-top': {
      radius: 16.608
    },
    'text-1': {
      fontSize: 2
    },
    'text-2': {
      fontSize: 4.023
    }
  },
  'template-pro-filter-coffee-rye': {
    'arc-top': {
      letterSpacing: 0.64,
      radius: 15.833,
      angleOffset: 1.23
    },
    'arc-bottom': {
      letterSpacing: 0.64
    }
  },
  'template-pro-ex-libris-blackletter': {
    'arc-top': {
      radius: 14.538
    }
  },
  'template-pro-malabar-restaurant': {
    'arc-top': {
      letterSpacing: 0.71,
      radius: 17.628
    },
    'arc-bottom': {
      letterSpacing: 0.71
    }
  },
  'template-pro-panchayat-seal': {
    'arc-top': {
      letterSpacing: 0.49
    },
    'arc-bottom': {
      letterSpacing: 0.47
    }
  },
  'template-pro-real-estate-seal': {
    'arc-top': {
      radius: 15.687
    }
  }
};
