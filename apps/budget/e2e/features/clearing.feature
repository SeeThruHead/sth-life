Feature: Clearing and flagging transactions
  Marking a transaction cleared says the bank shows it; the account's cleared and uncleared balances
  follow. A flag colours a transaction so it stands out, and can be taken off again.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I record "Corner Store" spending "45.50" in "Groceries" with the memo "weekly shop" on "Chequing"

  Scenario: Clearing and unclearing a transaction
    When I mark "Corner Store" cleared
    Then "Corner Store" is "Cleared"
    And the account shows "$954.50" cleared and "$0.00" uncleared
    And the server stores the phone's "v1.TransactionCleared"
    When I mark "Corner Store" uncleared
    Then "Corner Store" is "Uncleared"
    And the account shows "$1,000.00" cleared and "-$45.50" uncleared
    And the server stores the phone's "v1.TransactionUncleared"

  Scenario: Flagging a transaction and taking the flag off
    When I flag "Corner Store" "Red flag"
    Then "Corner Store" has a "red" flag
    And the server stores the phone's "v1.TransactionFlagged"
    When I flag "Corner Store" "No flag"
    Then "Corner Store" has no flag
