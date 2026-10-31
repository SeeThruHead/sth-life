Feature: Transfers between accounts
  A transfer is entered in one account's register with "Transfer: <account>" as the payee. Both accounts
  show it and their balances move. Between two budget accounts the money stays in the budget, so it takes
  no category; a payment to a tracking account leaves the budget, so it takes one.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the account "Savings" with a balance of "500.00"
    And I add the "Tracking" account "Car Loan" with a balance of "-8000.00"
    And I add the category group "Bills"
    And I add the category "Car Payment" to "Bills"
    And I assign "300.00" to "Car Payment"

  Scenario: Moving money between two budget accounts
    When I transfer "200.00" from "Chequing" to "Savings"
    Then the account "Chequing" shows "$800.00"
    And the account "Savings" shows "$700.00"
    And Ready to Assign is "$1,200.00"
    And the server stores the phone's "v1.TransferRecorded"
    When I open the account "Savings"
    Then the register has an uncleared "Transfer: Chequing" of "$200.00" in "Transfer" with the memo ""

  Scenario: Paying a tracking account from the budget takes a category
    When I transfer "250.00" from "Chequing" to "Car Loan" for "Car Payment"
    Then the account "Chequing" shows "$750.00"
    And the account "Car Loan" shows "-$7,750.00"
    And "Car Payment" in "Bills" has "$300.00" assigned, "-$250.00" activity and "$50.00" available
