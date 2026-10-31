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

  Scenario: Spending by category totals each group and category from the purchases
    Given I add the category group "Fun"
    And I add the category "Games" to "Fun"
    When I record "Corner Store" spending "200.00" in "Groceries" with the memo "" on "Chequing"
    And I record "Arcade" spending "50.00" in "Games" with the memo "" on "Chequing"
    And I open the "Spending by category" report
    Then the spending report says "All groups" spent "$250.00"
    And the spending report lists "Bills" at "$200.00" and "80%"
    And the spending report lists "Fun" at "$50.00" and "20%"
    When I open "Bills" in the spending report
    Then the spending report says "Bills" spent "$200.00"
    And the spending report lists "Groceries" at "$200.00" and "100%"

  Scenario: Net worth adds what the accounts hold and takes away what is owed
    Given I add the "Credit card" account "Visa" with a balance of "-300.00"
    And I open the "Net worth" report
    Then the net worth for "October 2026" is "$1,200.00"
    And the net worth report shows assets of "$1,500.00" and debts of "$300.00"

  Scenario: Income vs expense sets each month's income against its spending
    When I record "Employer" income "3000.00" to "Inflow: Ready to Assign" on "Chequing"
    And I record "Corner Store" spending "200.00" in "Groceries" with the memo "" on "Chequing"
    And I open the "Income vs expense" report
    Then the income vs expense row "Employer" totals "$3,000.00"
    And the income vs expense row "Groceries" totals "$200.00"
    And the income vs expense row "Net Income" totals "$2,800.00"
    And the income vs expense report has no row "Starting Balance"
