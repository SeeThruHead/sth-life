Feature: Deleting transactions
  A transaction opened in the register can be deleted. It leaves the register and every balance it
  touched goes back to what it was.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "1000.00"
    And I add the category group "Bills"
    And I add the category "Groceries" to "Bills"
    And I assign "300.00" to "Groceries"
    And I record "Corner Store" spending "45.50" in "Groceries" with the memo "weekly shop" on "Chequing"

  Scenario: Deleting a transaction puts every balance back
    When I delete "Corner Store"
    Then the register has no "Corner Store"
    And the account "Chequing" shows "$1,000.00"
    And "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$300.00" available
    And the server stores the phone's "v1.TransactionDeleted"
    When I reload the page
    Then "Groceries" in "Bills" has "$300.00" assigned, "$0.00" activity and "$300.00" available
