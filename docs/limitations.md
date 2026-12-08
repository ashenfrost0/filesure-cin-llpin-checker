# Known limitations

- Format and code recognition are separate from the MCA registry. The checker cannot establish incorporation, current listing, legal status or the existence of a company.
- Some alphabetic state and company codes may be unfamiliar to this local mapping. The application identifies the source segment and links to the official registry. The mapping is versioned with the source.
- CIN industry codes are displayed as digit strings. A current NIC list would be an unsuitable universal validation rule for historical CINs.
- LLPIN encodes an identifier series and serial digits. Registered office, listing and incorporation year require an MCA lookup. Other identifier families such as FLLPIN and FCRN are outside the assignment.
- The current-year rule relies on the device clock. The code omits an unsupported universal lower bound. Extremely damaged strings can have an unknown type.
- Spreadsheet programs and import settings vary. JSON gives an unmodified representation of the original text.
- Static GitHub Pages hosting limits custom response headers. Automated browser checks do not stand in for real hardware or screen-reader sessions.
