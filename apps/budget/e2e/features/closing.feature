Feature: Closing an account
  An account that holds nothing can be closed. It leaves the open accounts in the sidebar and is kept under Closed,
  with its history, and can be reopened. An account that still holds money can't be closed until it is at $0.00.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the account "Old Savings" with a balance of "0.00"

  Scenario: A zero-balance account is closed, kept under Closed, and reopened
    When I close the account "Old Savings"
    Then the account "Old Savings" is listed under "Closed"
    And the account "Old Savings" is not listed under "Cash"
    And the closed account takes no new transactions
    And the server stores the phone's "v1.AccountClosed"
    When I reload the page
    Then the account "Old Savings" is listed under "Closed"
    When I reopen the account "Old Savings"
    Then the account "Old Savings" is listed under "Cash"
    And the server stores the phone's "v1.AccountReopened"

  Scenario: An account that holds money can't be closed
    When I try to close the account "Chequing"
    Then the account page says "Chequing holds $1,000.00. Bring it to $0.00 before closing it."
    And the account "Chequing" is listed under "Cash"
