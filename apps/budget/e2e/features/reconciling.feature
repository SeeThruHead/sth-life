Feature: Reconciling an account
  Reconciling checks the account's cleared balance against the bank. When they agree, every cleared
  transaction is reconciled and locked. When they don't, an adjustment for the difference is recorded
  first, then everything is reconciled.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I assign "300.00" to "Groceries"
    And I record "Corner Store" spending "45.50" in "Groceries" with the memo "" on "Chequing"
    And I mark "Corner Store" cleared

  Scenario: The bank agrees, so the cleared transactions are reconciled and locked
    When I reconcile "Chequing" confirming its cleared balance of "$954.50"
    Then "Corner Store" is "Reconciled"
    And the server stores the phone's "v1.AccountReconciled"
    When I press the lock on "Corner Store"
    Then "Corner Store" is "Reconciled"

  Scenario: The bank differs, so an adjustment is recorded before reconciling
    When I reconcile "Chequing" at a bank balance of "950.00" with an adjustment of "-$4.50"
    Then "Corner Store" is "Reconciled"
    And "Reconciliation Balance Adjustment" is "Reconciled"
    And the account "Chequing" shows "$950.00"
    And Ready to Assign is "$695.50"
    And the server stores the phone's "v1.AccountReconciled"
