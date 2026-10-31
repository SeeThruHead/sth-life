Feature: Choosing a category
  The editor's category field opens a searchable list of every category under its group, each with what it
  has available this month. On a desktop the field itself is the search box; Split and transfers to the other accounts are rows at the bottom of the same list.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the account "Savings" with a balance of "500.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Household" to "Bills"
    And I assign "300.00" to "Groceries"

  Scenario: Typing narrows the list, each category shows what it has, and Enter picks the first match
    When I open the category picker for a new transaction on "Chequing"
    Then the picker shows "Groceries" with "$300.00" available
    And the picker shows "Household" with "$0.00" available
    When I search the categories for "gro"
    Then the picker doesn't show "Household"
    When I press Enter in the picker
    Then the transaction's category is "Groceries"

  Scenario: Split and transfers are chosen from the same list
    When I open the category picker for a new transaction on "Chequing"
    Then the picker offers "Split" and "Transfer: Savings"
    When I choose "Transfer: Savings" in the picker
    Then the transaction's payee is "Transfer: Savings"
