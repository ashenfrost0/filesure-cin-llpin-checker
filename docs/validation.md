# Validation rules and research

## Corporate Identity Number

Section 7(3) of the Companies Act, 2013 provides for the Registrar to allot the CIN on incorporation. [India Code, Companies Act](https://www.indiacode.nic.in/bitstream/123456789/15198/1/the_companies_act%2C_2013_no._18_of_2013_date_29.08.2013.pdf#page=27)

The Reserve Bank of India describes the six fields of the MCA21 identifier. The Ministry of Statistics and Programme Implementation's ASI manual publishes the field widths, classification examples, and NIC-2004 basis. [RBI report, section VII.42](https://rbi.org.in/SCRIPTS/PublicationReportDetails.aspx?FromDate=3%2F18%2F2009&SECID=21&SUBSECID=0) · [MoSPI ASI instructions](https://www.mospi.gov.in/sites/default/files/publication_reports/instruction_for_filling_part-I-II_ASI_Schd16-17.pdf#page=4)

| Positions | Field                                      | Application rule                                                                                                                                                 |
| --------- | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1         | Listing                                    | L displays Listed and U displays Unlisted. This is the status encoded by the supplied CIN.                                                                       |
| 2–6       | Industry code                              | Five ASCII digits. Keep the code as written. MCA has historical assignments and the checker does not apply a modern NIC list to earlier records.                 |
| 7–8       | Registered-office state or union territory | Two ASCII letters. Map sourced codes and aliases, including OR, UR, CT, DD and DN. An unfamiliar code is shown with a warning.                                   |
| 9–12      | Incorporation year                         | Four ASCII digits, excluding year 0000 and future years. The browser calendar year is the upper bound. Historical years use no arbitrary lower cutoff.           |
| 13–15     | Company classification                     | Three ASCII letters. Common codes include PTC, PLC, OPC, GOI and SGC. The map also covers published variants such as PUB. Unrecognised values produce a warning. |
| 16–21     | ROC registration number                    | Six ASCII digits. Leading zeroes are preserved. The code cannot establish whether a number was allocated.                                                        |

The two-letter labels are drawn from reported CIN usage and preserve historical codes even after a rename or reorganisation. Listing and classification labels follow published examples. The mappings are interpretive rather than exhaustive. An unknown alphabetic segment can be structurally valid while its meaning still requires verification. [Historical CIN breakdown](https://groups.google.com/g/cschennai/c/IJXKiKugJII) · [Current and historical code comparison](https://legaljini.com/tools/cin-search/) · [Classification cross-check](https://www.dailytools.in/india-utilities/cin-decoder)

## Limited Liability Partnership Identification Number

Section 12 of the Limited Liability Partnership Act, 2008 covers registration and the Registrar's certificate of incorporation. [India Code, LLP Act](https://www.indiacode.nic.in/bitstream/123456789/2023/1/A2009-06.pdf#page=9)

MCA's registered LLP list gives examples of a three-letter series, a plain ASCII hyphen, and four digits. The entire value identifies the LLP. The checker displays “Not encoded in LLPIN” for listing, industry, state, and incorporation year. FLLPIN and FCRN identify other registry categories outside the supplied assignment. [MCA list of LLPs registered during 2011](https://www.mca.gov.in/Ministry/pdf/List%20of%20LLPs-2011.pdf#page=20) · [MCA Form 3 FAQ, entity identifiers](https://www.mca.gov.in/content/dam/mca/pdf/Revised-Filing-Steps-and-FAQs-of-Form-3-LLP-20230607.pdf#page=3)

## Batch handling

Each nonblank physical line becomes an indexed result. The checker preserves original text, converts lowercase ASCII letters to uppercase, and trims spaces and tabs at the edges. It flags internal whitespace and look-alike Unicode and keeps the offending identifier visible. Later appearances of the same normalised string reference its first line. A duplicate can have a valid format. Warnings describe codebook uncertainty independently of structural errors.

A short or badly corrupted identifier can be ambiguous. The checker uses length and recognisable prefixes for targeted feedback and displays Unknown when there is no clear candidate. Current company facts and unusual identifiers require an independent lookup. [MCA master data services](https://www.mca.gov.in/content/mca/global/en/mca/master-data/MDS.html)

## Evidence and confidence

| Rule                              | Confidence                                        | Interpretation and evidence                                                                                                                              |
| --------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The six CIN widths and L/U status | High                                              | RBI MCA21 description and ASI field table confirm the widths and intended meaning. A listing indicator is decoded as supplied.                           |
| NIC and ROC registration          | High for widths                                   | Five and six digits respectively. Both are strings, with any leading zeroes retained. No current NIC allowlist is imposed.                               |
| Incorporation year                | High for width, application rule for plausibility | Four digits are documented. Year zero and dates beyond the device calendar year are rejected. No universal historic start year was established.          |
| State segment                     | High for width, mixed by code                     | Legacy OR, UR, CT, DD and DN are retained. TZ is documented for Tamil Nadu, including Coimbatore. Recent and older records can use alternate codes.      |
| Company class                     | High for widths and ASI examples                  | ASI documents PTC, PLC, GOI, SGC, FLC, FTC, ULL, ULT, GAP, GAT and NPL. OPC and PUB are supported as observed statutory or RBI registry classifications. |
| LLPIN                             | High for observed domestic pattern                | Three letters, ASCII hyphen and four digits. The code does not imply the listing, state, or incorporation year. FLLPIN has a separate form family.       |

The reviewed sources did not establish DH as a CIN state code. A well-formed DH segment therefore gets the same verification warning as any unfamiliar state code. Company classification FTC follows the published ASI wording for a private limited foreign company incorporated in India. [ASI Instruction Manual, section 3.3.3](https://descg.gov.in/pdf/asi/manual/ASI_Instruction_Manual_2016-17.PDF#page=24) · [MCA historical company examples](https://www.mca.gov.in/Ministry/pdf/Chit_Fund_Companies_6nov2008.pdf#page=49) · [MCA LLP Form 3 FAQ](https://www.mca.gov.in/content/dam/mca/pdf/Revised-Filing-Steps-and-FAQs-of-Form-3-LLP-20230607.pdf#page=4)
