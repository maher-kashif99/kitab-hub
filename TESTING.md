# Kitab Hub — Testing Documentation

Test areas follow the master specification (§16). "Pass" means the expected behaviour below is observed on the live site (Supabase build).

## 1. Authentication
| # | Case | Expected |
|---|---|---|
| A1 | Register with a new email | Account created; member is signed in and lands on the Member Dashboard. |
| A2 | Register with an existing email | Clear error: account already exists; no duplicate record. |
| A3 | Login with valid credentials | Member → Member Dashboard; Librarian → Admin Dashboard. |
| A4 | Login with a wrong password | Error shown; no session created. |
| A5 | Open `admin/dashboard.html` as a member/guest | Restricted Area notice; no statistics or records visible. |
| A6 | Open a member page as librarian/guest | Restricted Area notice for the member area. |
| A7 | Forgot password | Reset request accepted (live mode emails a link; development mode logs it). |

## 2. Book Management (librarian)
| # | Case | Expected |
|---|---|---|
| B1 | Add a book with 3 copies | Book appears in catalog and Manage Books; 3 copy rows are generated. |
| B2 | Edit a book's title/shelf | Updated values appear everywhere; history keeps working. |
| B3 | Delete a book that has history | Book removed from catalog; past transactions still display its title. |
| B4 | Search by title / author / category / ISBN | Only matching books are listed; counts update. |
| B5 | Availability filter | "Available" shows only books with at least one available copy. |

## 3. Member Management
| # | Case | Expected |
|---|---|---|
| M1 | Add a member record | Member appears in Manage Members. |
| M2 | Update member profile | New details persist after reload. |
| M3 | Search members | Matching members only. |
| M4 | Deactivate a member, then try to issue to them | Issue is rejected with a clear message. |

## 4. Issue & Return
| # | Case | Expected |
|---|---|---|
| I1 | Issue an available copy | Transaction created with due date = issue date + configured loan days; copy becomes Issued; available count drops by 1. |
| I2 | Issue a book with no available copies | Book is not offered in the issue list; request flow is suggested. |
| I3 | Issue beyond the member limit (default 3) | Rejected with the limit message. |
| I4 | Return an on-time book | Status Returned; copy becomes Available; no fine. |
| I5 | Return a book 5 days late at Rs 20/day | Fine of Rs 100 created with status Pending. |
| I6 | Return the same transaction twice | Second return is impossible (transaction already closed). |

## 5. Book Requests & Notifications
| # | Case | Expected |
|---|---|---|
| R1 | Request an unavailable book | Request saved with status Pending; member sees it under My Requests. |
| R2 | Duplicate request for the same book | Blocked with a message. |
| R3 | Return a requested book | Requester(s) are notified once, status becomes Notified; the book is NOT auto-issued. |
| R4 | Cancel a pending request | Status becomes Cancelled. |

## 6. Fines
| # | Case | Expected |
|---|---|---|
| F1 | Member opens Pay Fine Online | Dummy JazzCash, Easypaisa and Bank Transfer accounts are shown with the amount due. |
| F2 | Member submits a payment without a screenshot, sender name or transaction ID | Submission is blocked with a clear message for each missing item. |
| F3 | Member attaches a screenshot by upload, drag-and-drop and Ctrl+V paste | The screenshot preview appears in all three cases. |
| F4 | Member submits a valid online payment | Fine status becomes Verification Pending; the balance is NOT cleared yet; the payment appears in the librarian verification queue with its screenshot. |
| F5 | Librarian opens the screenshot and verifies a full payment | Payment becomes Verified; fine becomes Paid; member is notified. |
| F6 | Librarian verifies a partial payment | Fine becomes Partially Paid with the correct remaining balance. |
| F7 | Librarian rejects a payment with a reason | Payment becomes Rejected; fine returns to Pending; member sees the reason and can submit again. |
| F8 | Librarian records a cash payment / waives a fine | Status becomes Paid / Partially Paid / Waived as before; member balance updates. |

## 7. Reports
| # | Case | Expected |
|---|---|---|
| P1 | Generate a report | All figures match the underlying records (books, copies, members, transactions, fines). |
| P2 | Date-range filter | Transaction counts respect the selected range. |
| P3 | Export CSV | A transactions CSV downloads with one row per transaction. |

## 8. Email / Notification Log (development mode)
| # | Case | Expected |
|---|---|---|
| E1 | Registration, issue, return, fine, availability events | Each event creates an in-app notification and an email-log entry with status `logged` — nothing is falsely marked as delivered. |

## 9. Responsive checks
| # | Case | Expected |
|---|---|---|
| V1 | Public site at 375px | Burger button opens/closes the full navigation; no horizontal scrolling. |
| V2 | Dashboards at 375px | Sidebar is hidden behind the burger toggle and slides in/out; content remains readable. |
| V3 | Tablet at 768px | Layouts stack cleanly; tables scroll inside their container. |
