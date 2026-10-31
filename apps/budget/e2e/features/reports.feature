Feature: Reports
  The reports read the person's own budget. Balance over time shows each account's balance at the end of every month,
  and the month's total for the accounts shown.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the account "Savings" with a balance of "500.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"

  Scenario: Balance over time reads each account's balance at the end of the month
    When I record "Corner Store" spending "200.00" in "Groceries" with the memo "" on "Chequing"
    And I open the "Balance over time" report
    Then the balance for "October 2026" is "$1,300.00"
    And the balances for "October 2026" read "Chequing: $800.00" and "Savings: $500.00"
    When I hide "Savings" in the balance report
    Then the balance for "October 2026" is "$800.00"
    When I reload the page
    And I open the "Balance over time" report
    Then the balance for "October 2026" is "$1,300.00"
