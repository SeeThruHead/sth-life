Feature: Accounts
  Opening an account brings its current balance into the budget as a cleared starting balance,
  so it shows on the account and, for an account on the budget, in Ready to Assign.

  Scenario: Opening an account with a starting balance puts the money in Ready to Assign
    Given I have a budget
    When I add the account "Chequing" with a balance of "1250.00"
    Then the account "Chequing" shows "$1,250.00"
    And Ready to Assign is "$1,250.00"
    And the server stores the phone's "v1.AccountOpened"
    And the server stores the phone's "v1.TransactionRecorded"
    When I open the account "Chequing"
    Then the register has a cleared "Starting Balance" of "$1,250.00"
    When I reload the page
    Then Ready to Assign is "$1,250.00"

  Scenario: A tracking account holds its balance outside the budget
    Given I have a budget
    When I add the "Tracking" account "House" with a balance of "500000.00"
    Then the account "House" shows "$500,000.00"
    And the account "House" is listed under "Tracking"
    And Ready to Assign is "$0.00"
    And the server stores the phone's "v1.AccountOpened"
